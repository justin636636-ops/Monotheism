#!/usr/bin/env python3
import argparse
from pathlib import Path
import sys

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = ROOT / "Monotheism - Full color"
DEFAULT_OUTPUT = ROOT / "assets" / "cards"
SHEET_SIZE = (3300, 2550)
OUTPUT_SIZE = (750, 1050)

# The six vertical and four horizontal crop marks form three columns and two rows.
# Detection searches near these nominal 300dpi positions and uses each mark's center.
EXPECTED_X = (450, 1200, 1275, 2025, 2100, 2850)
EXPECTED_Y = (190, 1238, 1312, 2360)
SEARCH_RADIUS = 18
INK_THRESHOLD = 210


def parse_args():
    parser = argparse.ArgumentParser(description="Extract Monotheism full-color cards from TIFF print sheets.")
    parser.add_argument("--source-dir", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--contact-sheet", type=Path, help="Optional PNG contact sheet for visual QA.")
    return parser.parse_args()


def load_sheet(source_dir, filename):
    path = source_dir / filename
    if not path.exists():
        raise SystemExit(f"Missing source sheet: {path}")
    image = Image.open(path)
    if image.size != SHEET_SIZE:
        raise SystemExit(f"Unexpected sheet size for {path.name}: {image.size}, expected {SHEET_SIZE}")
    return image.convert("RGB"), image.info.get("icc_profile")


def dark_count(values):
    return sum(pixel < INK_THRESHOLD for pixel in values)


def vertical_score(gray, x):
    top = gray.crop((x, 0, x + 1, 180)).tobytes()
    bottom = gray.crop((x, gray.height - 180, x + 1, gray.height)).tobytes()
    return dark_count(top) + dark_count(bottom)


def horizontal_score(gray, y):
    left = gray.crop((0, y, 350, y + 1)).tobytes()
    right = gray.crop((gray.width - 350, y, gray.width, y + 1)).tobytes()
    return dark_count(left) + dark_count(right)


def mark_center(gray, expected, axis):
    score = vertical_score if axis == "x" else horizontal_score
    positions = range(expected - SEARCH_RADIUS, expected + SEARCH_RADIUS + 1)
    scored = [(position, score(gray, position)) for position in positions]
    peak = max(value for _, value in scored)
    minimum_peak = 80 if axis == "x" else 150
    if peak < minimum_peak:
        raise ValueError(f"Could not find {axis}-axis crop mark near {expected}; peak score was {peak}")
    line = [position for position, value in scored if value >= peak * 0.85]
    center = round(sum(line) / len(line))
    if abs(center - expected) > SEARCH_RADIUS:
        raise ValueError(f"Detected {axis}-axis crop mark {center} too far from expected {expected}")
    return center


def detect_crop_boxes(image):
    gray = image.convert("L")
    x_marks = [mark_center(gray, expected, "x") for expected in EXPECTED_X]
    y_marks = [mark_center(gray, expected, "y") for expected in EXPECTED_Y]
    x_pairs = [(x_marks[0], x_marks[1]), (x_marks[2], x_marks[3]), (x_marks[4], x_marks[5])]
    y_pairs = [(y_marks[0], y_marks[1]), (y_marks[2], y_marks[3])]

    widths = [right - left for left, right in x_pairs]
    heights = [bottom - top for top, bottom in y_pairs]
    if not all(740 <= width <= 765 for width in widths):
        raise ValueError(f"Unexpected card widths from crop marks: {widths}")
    if not all(1035 <= height <= 1060 for height in heights):
        raise ValueError(f"Unexpected card heights from crop marks: {heights}")

    boxes = [[(left, top, right, bottom) for left, right in x_pairs] for top, bottom in y_pairs]
    return boxes, x_marks, y_marks


def crop_card(image, boxes, row, col):
    return image.crop(boxes[row][col]).resize(OUTPUT_SIZE, Image.Resampling.LANCZOS)


def save_card(output_dir, name, image, icc_profile):
    output_dir.mkdir(parents=True, exist_ok=True)
    options = {"quality": 92, "method": 6}
    if icc_profile:
        options["icc_profile"] = icc_profile
    image.save(output_dir / f"{name}.webp", "WEBP", **options)


def build_contact_sheet(output_dir, destination, names):
    thumb_size = (150, 210)
    label_height = 24
    columns = 6
    rows = (len(names) + columns - 1) // columns
    sheet = Image.new("RGB", (columns * 170 + 20, rows * (thumb_size[1] + label_height + 14) + 20), "white")
    draw = ImageDraw.Draw(sheet)
    for index, name in enumerate(names):
        card = Image.open(output_dir / f"{name}.webp").convert("RGB")
        card.thumbnail(thumb_size, Image.Resampling.LANCZOS)
        x = 20 + (index % columns) * 170
        y = 18 + (index // columns) * (thumb_size[1] + label_height + 14)
        sheet.paste(card, (x, y))
        draw.text((x, y + thumb_size[1] + 4), name, fill="black")
    destination.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(destination, "PNG")


def main():
    args = parse_args()
    generated = []

    god_number = 1
    for page_number in range(1, 5):
        filename = f"Monotheism Print and Play {page_number:02d}.tif"
        image, icc = load_sheet(args.source_dir, filename)
        boxes, x_marks, y_marks = detect_crop_boxes(image)
        print(f"{filename}: x={x_marks}, y={y_marks}")
        for row in range(2):
            for col in range(3):
                name = f"god-{god_number:02d}"
                save_card(args.output_dir, name, crop_card(image, boxes, row, col), icc)
                generated.append(name)
                god_number += 1

    image, icc = load_sheet(args.source_dir, "Monotheism Print and Play 05.tif")
    boxes, x_marks, y_marks = detect_crop_boxes(image)
    print(f"Monotheism Print and Play 05.tif: x={x_marks}, y={y_marks}")
    for row, col in ((0, 0), (0, 1), (0, 2), (1, 0), (1, 1)):
        name = f"god-{god_number:02d}"
        save_card(args.output_dir, name, crop_card(image, boxes, row, col), icc)
        generated.append(name)
        god_number += 1
    save_card(args.output_dir, "worshiper-haruspex", crop_card(image, boxes, 1, 2), icc)
    generated.append("worshiper-haruspex")

    image, icc = load_sheet(args.source_dir, "Monotheism Print and Play 06.tif")
    boxes, x_marks, y_marks = detect_crop_boxes(image)
    print(f"Monotheism Print and Play 06.tif: x={x_marks}, y={y_marks}")
    worshipers = {
        "worshiper-kikazaru": (0, 0),
        "worshiper-iwazaru": (0, 1),
        "worshiper-mizaru": (0, 2),
        "worshiper-spirit-guide": (1, 0),
        "worshiper-poet": (1, 1),
        "worshiper-pretender": (1, 2),
    }
    for name, (row, col) in worshipers.items():
        save_card(args.output_dir, name, crop_card(image, boxes, row, col), icc)
        generated.append(name)

    image, icc = load_sheet(args.source_dir, "Monotheism Print and Play Card Backs 5.tif")
    boxes, x_marks, y_marks = detect_crop_boxes(image)
    print(f"Monotheism Print and Play Card Backs 5.tif: x={x_marks}, y={y_marks}")
    save_card(args.output_dir, "worshiper-haruspex-back", crop_card(image, boxes, 1, 0), icc)
    generated.append("worshiper-haruspex-back")

    image, icc = load_sheet(args.source_dir, "Monotheism Print and Play 06 Card Backs.tif")
    boxes, x_marks, y_marks = detect_crop_boxes(image)
    print(f"Monotheism Print and Play 06 Card Backs.tif: x={x_marks}, y={y_marks}")
    worshiper_backs = {
        "worshiper-mizaru-back": (0, 0),
        "worshiper-iwazaru-back": (0, 1),
        "worshiper-kikazaru-back": (0, 2),
        "worshiper-pretender-back": (1, 0),
        "worshiper-poet-back": (1, 1),
        "worshiper-spirit-guide-back": (1, 2),
    }
    for name, (row, col) in worshiper_backs.items():
        save_card(args.output_dir, name, crop_card(image, boxes, row, col), icc)
        generated.append(name)

    image, icc = load_sheet(args.source_dir, "Monotheism Print and Play Card Backs 1 to 4.tif")
    boxes, x_marks, y_marks = detect_crop_boxes(image)
    print(f"Monotheism Print and Play Card Backs 1 to 4.tif: x={x_marks}, y={y_marks}")
    save_card(args.output_dir, "god-back", crop_card(image, boxes, 0, 0), icc)
    generated.append("god-back")

    if god_number != 30 or len(generated) != 44 or len(set(generated)) != 44:
        raise SystemExit(f"Asset mapping error: generated {len(generated)} entries, next god number is {god_number}")
    for name in generated:
        with Image.open(args.output_dir / f"{name}.webp") as card:
            if card.size != OUTPUT_SIZE:
                raise SystemExit(f"Unexpected output size for {name}: {card.size}, expected {OUTPUT_SIZE}")
    if args.contact_sheet:
        build_contact_sheet(args.output_dir, args.contact_sheet, generated)
        print(f"Wrote contact sheet to {args.contact_sheet}")
    print(f"Wrote {len(generated)} full-color card assets to {args.output_dir}")


if __name__ == "__main__":
    sys.exit(main())
