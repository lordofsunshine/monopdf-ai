type BaseTemplateOptions = {
  title: string;
  language: string;
  direction: "ltr" | "rtl";
  fontCss: string;
  styleCss: string;
  body: string;
};

export function createBaseTemplate({
  title,
  language,
  direction,
  fontCss,
  styleCss,
  body,
}: BaseTemplateOptions) {
  return `<!doctype html>
<html lang="${language}" dir="${direction}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${fontCss}${styleCss}</style>
</head>
<body>
${body}
</body>
</html>`;
}
