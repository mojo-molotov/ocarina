{{- /* The Markdown version of a page, at <page>/index.md: its source, with the links between
       articles pointing at Markdown versions too, and the images at their absolute URL. */ -}}
{{- $page := . -}}
{{- $body := .RawContent -}}
{{- range findRESubmatch `\]\(([^()\s:]+?\.md|[^()\s:]+?/)(#[^()\s]*)?\)` $body | uniq -}}
  {{- $match := index . 0 -}}
  {{- $anchor := index . 2 -}}
  {{- $path := index . 1 | replaceRE `\.md$` "" | replaceRE `(^|/)README$` "" | strings.TrimSuffix "/" | default "." -}}
  {{- with $page.GetPage $path -}}
    {{- with .OutputFormats.Get "markdown" -}}
      {{- $body = replace $body $match (printf "](%s%s)" .Permalink $anchor) -}}
    {{- end -}}
  {{- end -}}
{{- end -}}
{{- replace $body "](/assets/" (printf "](%s" ("assets/" | absURL)) | safeHTML -}}
