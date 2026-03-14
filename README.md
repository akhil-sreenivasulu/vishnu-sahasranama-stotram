# Vishnu Sahasranama Stotram

Static verse-by-verse Vishnu Sahasranama reader with:

- Poorva Peetika
- main Sahasranama shlokas
- Uttara Peetika / Phalashruti
- Sanskrit text, transliteration, and English explanation
- a local raw-source to JSON build step

## Build data

The project stores source HTML snapshots in [`raw/`](/Users/akhilsreenivasulu/Coding/march/vishnu-sahasranama-stotram/raw) and converts them into a local bundle:

```bash
node scripts/build-data.mjs
```

## Run locally

Serve the folder with any static server. Example:

```bash
python3 -m http.server 4173
```
