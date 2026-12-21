1	# Imported Starred GitHub Repos
2	
3	| Repo | Local Path | Description | Pipeline Stage |
4	| :--- | :--- | :--- | :--- |
5	
6	| firecrawl/firecrawl | (not cloned) | API for crawling & scraping → research data | 1. Research / Scraping |
7	| unclecode/crawl4AI | (not cloned) | Scrapes competitor docs + AI research into clean Markdown | 1. Research / Scraping |
8	| assafelovic/gpt-researcher | (not cloned) | 1,000 free credits/mo for cited research briefs | 1. Research / Scraping |
9	| arturseo-geo/ebook-publishing-skill | .claude/skills/ebook-publishing | Full ebook pipeline: formatting, metadata, platforms, EPUB build | 3. Build / Typesetting |
10	| jgm/pandoc | (not installed) | Standard Markdown→EPUB3 compiler with Lua filters + YAML metadata | 3. Build / Typesetting |
11	| typst/typst | (not installed) | Fast print-ready PDF compiler from Markdown (milliseconds) | 3. Build / Typesetting |
12	| Kozea/WeasyPrint | (not installed) | HTML→PDF renderer for designed ebooks (fallback) | 3. Build / Typesetting |
13	| w3c/epubcheck | (not installed, java present) | W3C EPUB3 conformance validator (run --json) | 4. QA / Validation |
14	| danjdewhurst/story-skills | (not cloned) | Multi-agent cited research briefs (2k–6k words) | 2. Drafting / Continuity |
15	| quarto-dev/quarto-cli | (not installed) | Single _quarto.yml builds HTML, EPUB, and PDF for code/data books | 3. Build / Typesetting |
16	| | | | |
17	| **Missing local CLI deps** | | | |
18	| pandoc | — | Install: `winget install Pandoc.Pandoc` or `choco install pandoc` | — |
19	| typst | — | Install: `winget install typst.typst` or `choco install typst` | — |
20	| epubcheck.jar | — | Ensure java on PATH; download from https://github.com/w3c/epubcheck/releases | — |
21	| weasyprint | — | pip install weasyprint (requires cairo, pango, etc.) | — |