# Qiwei Jia

Personal homepage for Qiwei Jia, a computer science undergraduate at USTC.

Open `index.html` in a browser to preview the site. It works offline without a build step. Typography and layout live in `style.css`. The optional theme toggle in `theme.js` saves a preference in the browser.

## Blogs

In `index.html`, paste one of the examples immediately below `<h2 id="blogs-heading">Blogs</h2>` so the newest post comes first. Replace the text and both forms of the date. The empty message disappears automatically.

For a short note, use a paragraph.

```html
<article class="entry">
  <p>Write your note here.</p>
  <time class="period" datetime="2026-12-19">Dec 19, 2026</time>
</article>
```

For a longer post, readers can open the title to read the full text on the homepage.

```html
<article class="entry">
  <details>
    <summary>Post title</summary>
    <p>First paragraph.</p>
    <p>Second paragraph.</p>
  </details>
  <time class="period" datetime="2026-12-19">Dec 19, 2026</time>
</article>
```

Open the file locally to check the result. Changes pushed to `main` are public on GitHub Pages.

## Assets

- The portrait is a cropped copy of a personal photo.
- The [SJTU emblem](https://vi.sjtu.edu.cn/index.php/articles/bulletin/13) comes from the university's visual identity system.
- The [USTC emblem](https://sz.ustc.edu.cn/cn_mobile/wdxz_show/13.html) identifies the university affiliation.
- The [X-Asset logo](https://race.xhth.cn/logo.jpg) comes from the [2026 competition site](https://race.xhth.cn/).

[View the website](https://jqw2006.github.io/). GitHub Pages serves the static files from the root of the main branch.
