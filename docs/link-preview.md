# Link preview cards

`public/og.jpg` and `public/share-card.jpg` are the pictures used when someone shares a Wordfire link. Each one is 1200 x 630. `public/og.png` and `public/share-card.png` are the same picture without JPEG compression.

The campfire photo, the title, the tagline, the site address, and the credit on the right live in `scripts/link-preview-base.png`. The render script does not redraw those. It only paints the version line in the lower left.

The line reads `Wordfire`, then the version, then the codename. The version is the text in the `VERSION` file at the project root. The codename is the README line that starts with `**Codename:**`.

From the project root:

```bash
python3 scripts/render_link_preview.py
```

The script needs Pillow and Satoshi Bold (the same face already used on the card). Satoshi is free to use from Fontshare. This repo does not include the font file. The script looks for `Satoshi-Bold.otf` in `scripts/fonts/`, in a Fontshare folder under the home directory, and in the system font folder.

After a version change, update `VERSION` and run the script again. After a codename change, update the Codename line in the README and run the script again. Both JPEG files are written from the same image, and both PNG files are copies of that same image.
