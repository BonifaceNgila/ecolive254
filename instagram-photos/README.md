# Social media photos

Put the photos from Ecolive Kenya's Instagram and Facebook here, then import them into the website.
Files in this folder are not committed to git; only this note is.

## 1. Download the photos

**Instagram** (signed in as the Ecolive Kenya account):
Settings → Accounts Centre → Your information and permissions → Download your information →
choose the Instagram account → *Some of your information* → tick **Content** → format **JSON**, media quality **High** → Create files.
Instagram emails a link when the download is ready (it can take a few hours).

**Facebook** (as an admin of the page):
Accounts Centre → Your information and permissions → Download your information → choose the page →
tick **Posts** and **Photos and videos** → format **JSON**, media quality **High**.

Unzip each download into this folder (sub-folders are fine). Photos saved by hand from the apps work too.

## 2. Import

```
cd server
npm run import-photos -- ../instagram-photos --dry-run   # see what would be imported
npm run import-photos -- ../instagram-photos             # import as Gallery drafts
```

- Every picture is stored as a file on the website and added to the **Gallery** as a draft, in an
  "Instagram" or "Facebook" album, with its caption as the title.
- Every Facebook post with real text (not just a line or two) becomes a **draft Story** in
  Stories & News, dated like the post and using its first photo. Add `--no-stories` to skip this.
- Open **Gallery** and **Stories & News** in the CMS, check each item (give stories a good title)
  and switch on **Published** for the ones to show. Take care with photos of children: publish
  only those with consent.
- Running it again is safe: pictures already on the site are skipped.
- Options: `--publish` (go live straight away), `--album "Football"`, `--min-kb 20` (skip small images).

On the live host, run the same command from cPanel's Terminal inside the app's Node environment.
