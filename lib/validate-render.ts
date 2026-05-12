import type { Page } from "playwright";

export type RenderChecks = {
  layoutOk: boolean;
  fontOk: boolean;
  overflowOk: boolean;
  textOk: boolean;
  structureOk: boolean;
  emptyPageOk: boolean;
  issues: string[];
};

type DomReport = {
  scrollWidth: number;
  viewportWidth: number;
  badText: string[];
  wideElements: string[];
  offscreenElements: string[];
  tinyText: string[];
  hasTitle: boolean;
  hasSections: boolean;
  bodyLength: number;
  missingImages: string[];
};

export async function validateRender(page: Page): Promise<RenderChecks> {
  const report = await page.evaluate<DomReport>(() => {
    const viewportWidth = window.innerWidth;
    const elements = Array.from(document.body.querySelectorAll("*"));
    const text = document.body.innerText || "";
    const badText = ["```", "undefined", "NaN", "null"].filter((token) =>
      text.includes(token),
    );

    const visibleElements = elements.filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden";
    });

    const wideElements = visibleElements
      .filter((element) => element.getBoundingClientRect().width > viewportWidth + 2)
      .slice(0, 8)
      .map((element) => element.tagName.toLowerCase());

    const offscreenElements = visibleElements
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.left < -2 || rect.right > viewportWidth + 2;
      })
      .slice(0, 8)
      .map((element) => element.tagName.toLowerCase());

    const tinyText = visibleElements
      .filter((element) => {
        const textContent = element.textContent?.trim() ?? "";
        if (textContent.length < 8) {
          return false;
        }
        const fontSize = Number.parseFloat(window.getComputedStyle(element).fontSize);
        return fontSize > 0 && fontSize < 8;
      })
      .slice(0, 8)
      .map((element) => element.tagName.toLowerCase());

    const missingImages = Array.from(document.images)
      .filter((image) => !image.complete || image.naturalWidth === 0)
      .slice(0, 8)
      .map((image) => image.alt || image.src);

    return {
      scrollWidth: document.body.scrollWidth,
      viewportWidth,
      badText,
      wideElements,
      offscreenElements,
      tinyText,
      hasTitle: Boolean(document.querySelector(".title")?.textContent?.trim()),
      hasSections: document.querySelectorAll(".section").length > 0,
      bodyLength: text.trim().length,
      missingImages,
    };
  });

  const issues = [
    report.scrollWidth > report.viewportWidth + 2
      ? `Horizontal overflow: ${report.scrollWidth}px body on ${report.viewportWidth}px viewport`
      : "",
    ...report.badText.map((token) => `Unexpected token in text: ${token}`),
    ...report.wideElements.map((tag) => `Element wider than page: ${tag}`),
    ...report.offscreenElements.map((tag) => `Element outside page bounds: ${tag}`),
    ...report.tinyText.map((tag) => `Text is too small in ${tag}`),
    ...report.missingImages.map((image) => `Image failed to load: ${image}`),
    report.hasTitle ? "" : "Missing document title",
    report.hasSections ? "" : "Missing document sections",
    report.bodyLength > 40 ? "" : "Document appears empty",
  ].filter(Boolean);

  return {
    layoutOk: !report.wideElements.length && !report.offscreenElements.length,
    fontOk: !report.tinyText.length,
    overflowOk: report.scrollWidth <= report.viewportWidth + 2,
    textOk: !report.badText.length,
    structureOk: report.hasTitle && report.hasSections,
    emptyPageOk: report.bodyLength > 40,
    issues,
  };
}

export function checksPassed(checks: RenderChecks) {
  return (
    checks.layoutOk &&
    checks.fontOk &&
    checks.overflowOk &&
    checks.textOk &&
    checks.structureOk &&
    checks.emptyPageOk
  );
}
