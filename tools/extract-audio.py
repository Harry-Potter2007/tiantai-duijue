#!/usr/bin/env python3
"""从 MP4 容器中只提取音频轨，重建为独立 M4A 文件。"""
import struct, sys

SRC = sys.argv[1]
DST = sys.argv[2]

buf = open(SRC, 'rb').read()
CONTAINERS = {'moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts'}


def parse(b, off, end):
    nodes = []
    while off + 8 <= end:
        size = struct.unpack('>I', b[off:off + 4])[0]
        typ = b[off + 4:off + 8].decode('latin1')
        hdr = 8
        if size == 1:
            size = struct.unpack('>Q', b[off + 8:off + 16])[0]
            hdr = 16
        elif size == 0:
            size = end - off
        if size < hdr or off + size > end:
            break
        node = {'type': typ, 'off': off, 'size': size, 'hdr': hdr, 'children': None}
        if typ in CONTAINERS:
            node['children'] = parse(b, off + hdr, off + size)
        nodes.append(node)
        off += size
    return nodes


def build(node, b, repl):
    typ = node['type']
    if node['children'] is not None:
        payload = b''.join(build(c, b, repl) for c in node['children'])
    else:
        payload = b[node['off'] + node['hdr']:node['off'] + node['size']]
    if typ in repl:
        payload = repl[typ](node, payload)
    return struct.pack('>I', 8 + len(payload)) + typ.encode('latin1') + payload


def find(nodes, typ):
    for n in nodes:
        if n['type'] == typ:
            return n
        if n['children']:
            r = find(n['children'], typ)
            if r:
                return r
    return None


def findall(nodes, typ):
    out = []
    for n in nodes:
        if n['type'] == typ:
            out.append(n)
        if n['children']:
            out += findall(n['children'], typ)
    return out


top = parse(buf, 0, len(buf))
moov = next(n for n in top if n['type'] == 'moov')
mvhd = next(c for c in moov['children'] if c['type'] == 'mvhd')

# ── 定位音频 trak ──
audio_trak = None
for trak in [c for c in moov['children'] if c['type'] == 'trak']:
    h = find(trak['children'], 'hdlr')
    if h and buf[h['off'] + h['hdr'] + 8:h['off'] + h['hdr'] + 12] == b'soun':
        audio_trak = trak
        break
if not audio_trak:
    sys.exit('未找到音频轨')

stbl = find(audio_trak['children'], 'stbl')

# ── 读采样表 ──
stsz = find(stbl['children'], 'stsz')
cnt = struct.unpack('>I', buf[stsz['off'] + stsz['hdr'] + 8:stsz['off'] + stsz['hdr'] + 12])[0]
sizes = list(struct.unpack('>%dI' % cnt, buf[stsz['off'] + stsz['hdr'] + 12:
                                              stsz['off'] + stsz['hdr'] + 12 + 4 * cnt]))

stco = find(stbl['children'], 'stco')
nc = struct.unpack('>I', buf[stco['off'] + stco['hdr'] + 4:stco['off'] + stco['hdr'] + 8])[0]
chunk_offs = list(struct.unpack('>%dI' % nc, buf[stco['off'] + stco['hdr'] + 8:
                                                stco['off'] + stco['hdr'] + 8 + 4 * nc]))

stsc = find(stbl['children'], 'stsc')
ns = struct.unpack('>I', buf[stsc['off'] + stsc['hdr'] + 4:stsc['off'] + stsc['hdr'] + 8])[0]
stsc_entries = [struct.unpack('>III', buf[stsc['off'] + stsc['hdr'] + 8 + 12 * i:
                                           stsc['off'] + stsc['hdr'] + 20 + 12 * i])
                for i in range(ns)]

mdhd = find(audio_trak['children'], 'mdhd')
ver = buf[mdhd['off'] + mdhd['hdr']]
if ver == 0:
    ts, dur = struct.unpack('>II', buf[mdhd['off'] + mdhd['hdr'] + 12:mdhd['off'] + mdhd['hdr'] + 20])
else:
    ts, dur = struct.unpack('>IQ', buf[mdhd['off'] + mdhd['hdr'] + 20:mdhd['off'] + mdhd['hdr'] + 32])

print('音频轨: timescale=%d duration=%d -> %.2f 秒' % (ts, dur, dur / ts))
print('采样帧=%d 总字节=%d  chunk=%d' % (cnt, sum(sizes), nc))

# ── 每个 chunk 的采样数 ──
spc = []
for c in range(1, nc + 1):
    v = None
    for fc, s, d in stsc_entries:
        if fc <= c:
            v = s
        else:
            break
    spc.append(v)

if sum(spc) != cnt:
    sys.exit('chunk 采样数之和 %d 与 stsz 帧数 %d 不符' % (sum(spc), cnt))

# ── 抽取 chunk 数据 ──
chunks = []
si = 0
for i in range(nc):
    start = chunk_offs[i]
    need = sum(sizes[si:si + spc[i]])
    data = buf[start:start + need]
    if len(data) != need:
        sys.exit('chunk %d 数据不足（需要 %d 实际 %d）' % (i + 1, need, len(data)))
    # 校验不越界到下一个 chunk
    if i + 1 < nc and start + need > chunk_offs[i + 1]:
        print('  警告: chunk %d 与下一个 chunk 区间重叠' % (i + 1))
    chunks.append(data)
    si += spc[i]

mdat_payload = b''.join(chunks)
print('音频数据: %d 字节 (%.1f KB)' % (len(mdat_payload), len(mdat_payload) / 1024))

# 帧大小分布，判断是否有内容
tiny = sum(1 for s in sizes if s <= 12)
print('帧大小: min=%d max=%d 平均=%.1f' % (min(sizes), max(sizes), sum(sizes) / len(sizes)))
print('极小帧(<=12字节, 接近静音): %d / %d' % (tiny, len(sizes)))

# ── 新 ftyp（M4A 品牌）──
ftyp_payload = b'M4A ' + struct.pack('>I', 0) + b'M4A mp42isom'
ftyp = struct.pack('>I', 8 + len(ftyp_payload)) + b'ftyp' + ftyp_payload

# ── 两遍构建：stco 偏移依赖 moov 长度 ──
def make_stco(offsets):
    def f(node, payload):
        return (struct.pack('>I', 0) + struct.pack('>I', len(offsets)) +
                b''.join(struct.pack('>I', o) for o in offsets))
    return f


# 第一遍：占位偏移，求 moov 长度
placeholder = [0] * nc
moov_1 = build(moov, buf, {'stco': make_stco(placeholder), 'trak': lambda n, p: b''})
moov_1 = build({'type': 'moov', 'off': 0, 'size': 0, 'hdr': 8, 'children': [
    mvhd, audio_trak]}, buf, {'stco': make_stco(placeholder)})
mdat_data_start = len(ftyp) + len(moov_1) + 8

# 第二遍：真实偏移
new_offs = []
cur = mdat_data_start
for d in chunks:
    new_offs.append(cur)
    cur += len(d)
moov_2 = build({'type': 'moov', 'off': 0, 'size': 0, 'hdr': 8, 'children': [
    mvhd, audio_trak]}, buf, {'stco': make_stco(new_offs)})
assert len(moov_2) == len(moov_1), 'moov 长度变化，偏移将失效'

mdat = struct.pack('>I', 8 + len(mdat_payload)) + b'mdat' + mdat_payload
out = ftyp + moov_2 + mdat
open(DST, 'wb').write(out)
print('已写出: %s  %d 字节 (%.1f KB)' % (DST, len(out), len(out) / 1024))

# ── 回读校验 ──
chk = open(DST, 'rb').read()
nodes = parse(chk, 0, len(chk))
md = next(n for n in nodes if n['type'] == 'mdat')
tr = [n for n in find(nodes, 'moov')['children'] if n['type'] == 'trak']
st = find(tr[0]['children'], 'stbl')
co = find(st['children'], 'stco')
n2 = struct.unpack('>I', chk[co['off'] + co['hdr'] + 4:co['off'] + co['hdr'] + 8])[0]
offs2 = list(struct.unpack('>%dI' % n2, chk[co['off'] + co['hdr'] + 8:co['off'] + co['hdr'] + 8 + 4 * n2]))
bad = 0
si = 0
for i in range(n2):
    need = sum(sizes[si:si + spc[i]])
    if offs2[i] + need > len(chk):
        bad += 1
    si += spc[i]
print('回读校验: trak=%d chunk=%d 越界=%d' % (len(tr), n2, bad))
print('结果: %s' % ('OK' if bad == 0 and n2 == nc else 'FAILED'))
