import struct
for v in [9.81, 0.5]:
    b = struct.pack('>f', v)
    h = b.hex().upper()
    print(f"  {v} -> 0x{h}")
