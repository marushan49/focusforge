"""Generate FocusForge icons using Python PIL."""
from PIL import Image, ImageDraw, ImageFont
import os

SIZES = [16, 32, 48, 128]
OUTPUT_DIR = "/home/admin/focusforge/extension/icons"
os.makedirs(OUTPUT_DIR, exist_ok=True)

def create_icon(size):
    """Create a FocusForge icon at the given size."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background circle - dark with green accent
    padding = max(1, size // 16)
    cx, cy = size // 2, size // 2
    radius = size // 2 - padding
    
    # Dark background circle
    draw.ellipse(
        [cx - radius, cy - radius, cx + radius, cy + radius],
        fill=(30, 30, 35, 255),
        outline=(76, 175, 80, 255),
        width=max(1, size // 16)
    )
    
    # Inner shield/flame shape representing focus
    inner_r = int(radius * 0.55)
    
    # Draw a flame/forge shape
    flame_points = []
    import math
    # Create a stylized anvil/forge shape
    top_y = cy - int(inner_r * 0.8)
    bot_y = cy + int(inner_r * 0.7)
    mid_y = cy - int(inner_r * 0.1)
    
    # Simple upward pointing shape (like a flame)
    flame_points = [
        (cx, top_y),  # top point
        (cx + int(inner_r * 0.6), mid_y),  # right mid
        (cx + int(inner_r * 0.4), bot_y),  # right bottom
        (cx - int(inner_r * 0.4), bot_y),  # left bottom
        (cx - int(inner_r * 0.6), mid_y),  # left mid
    ]
    
    # Green gradient effect - draw filled polygon
    draw.polygon(flame_points, fill=(76, 175, 80, 230))
    
    # Add a small inner flame
    small_r = int(inner_r * 0.3)
    small_top = cy - int(small_r * 1.2)
    small_bot = cy + int(small_r * 0.5)
    small_points = [
        (cx, small_top),
        (cx + int(small_r * 0.5), cy),
        (cx + int(small_r * 0.3), small_bot),
        (cx - int(small_r * 0.3), small_bot),
        (cx - int(small_r * 0.5), cy),
    ]
    if size >= 32:
        draw.polygon(small_points, fill=(200, 230, 200, 255))
    
    return img

for size in SIZES:
    icon = create_icon(size)
    icon.save(os.path.join(OUTPUT_DIR, f"icon{size}.png"))
    print(f"Created icon{size}.png")

# Also create notification icon
icon_notif = create_icon(128)
icon_notif.save(os.path.join(OUTPUT_DIR, "notification.png"))
print("Created notification.png")

print("All icons generated successfully!")
