import struct
for v in [9.81, 0.5]:
    print(f"  {v} -> 0x{struct.pack('>f', v).hex().upper()}")
