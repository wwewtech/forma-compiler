from PIL import Image
import os
for n in ['image38.png', 'image58.png']:
    p = os.path.join(r"C:\Users\pasha\Desktop\program\img-work", n)
    if os.path.exists(p):
        im = Image.open(p)
        print(f"  {n}: {im.size[0]}x{im.size[1]}, {im.mode}")
