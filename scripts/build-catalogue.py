#!/usr/bin/env python3
"""Rebuild the Vegetable Atlas catalogue from its checked source datasets.

This utility intentionally does not regenerate educational guides or image assignments.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

def read(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))

def write(name, value):
    (DATA / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

species = read("crop-profiles.json")
cultivars = read("named-cultivars.json")
forms = read("crop-form-guides.json")
groups = read("groups.json")
guides = read("guides.json")
manifest = read("guide-images.json")
all_records = species + cultivars + forms
slugs = [record.get("slug") for record in all_records]
if any(not slug for slug in slugs):
    raise SystemExit("Every catalogue record must have a slug.")
if len(set(slugs)) != len(slugs):
    raise SystemExit("Duplicate slugs found; catalogue not written.")
valid_slugs = set(slugs)
for record in all_records:
    parent = record.get("parentSlug")
    if parent and parent not in valid_slugs:
        raise SystemExit(f"Missing parent profile {parent!r} for {record['slug']!r}.")
if len(manifest) != len(guides) or any(guide["slug"] not in manifest for guide in guides):
    raise SystemExit("Every learning guide must retain its assigned image manifest entry.")
write("vegetables.json", all_records)
stats = {
    "catalogueRecords": len(all_records),
    "speciesProfiles": len(species),
    "namedCultivars": len(cultivars),
    "cropFormGuides": len(forms),
    "fruitFormGuides": len(forms),  # compatibility with shared legacy template identifiers
    "groupCount": len(groups),
    "educationalGuides": len(guides),
}
write("catalogue-stats.json", stats)
print(f"Rebuilt Vegetable Atlas catalogue: {len(species)} crop profiles, {len(cultivars)} named cultivar entries, {len(forms)} crop-form guides ({len(all_records)} total).")
print(f"Preserved {len(guides)} educational guides and {len(manifest)} individual guide image assignments.")
