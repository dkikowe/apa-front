// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  notifyManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import {
  MANGYSTAU_LIST_TITLE,
  REPORT_TITLES,
  reportFilename,
  type ReportType,
} from "../shared/report-names";
import { Reports } from "../web/src/OtherPages";

const downloads: string[] = [];
const requests: URL[] = [];
let root: Root;
let failCategories: boolean;
const categoryId = "abc123";
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
beforeAll(() => notifyManager.setScheduler(queueMicrotask));
afterAll(() => notifyManager.setScheduler((fn) => setTimeout(fn, 0)));

beforeEach(async () => {
  failCategories = false;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(new URL(url, "http://localhost"));
    if (url === "/api/payment-categories") {
      return failCategories
        ? Response.json({ message: "Service unavailable" }, { status: 503 })
        : Response.json({
            items: [{ _id: categoryId, name: "Көрме жарнасы", amount: 560000 }],
          });
    }
    if (url.startsWith("/api/reports/event-payments?")) {
      const year = new URL(url, "http://localhost").searchParams.get("year")!;
      return new Response(new Blob(["workbook"]), {
        headers: {
          "Content-Disposition":
            "attachment; filename*=UTF-8''" +
            encodeURIComponent(
              reportFilename(
                "event-payments",
                year,
                undefined,
                "Көрме жарнасы",
              ),
            ),
        },
      });
    }
    return url.startsWith("/api/participants?")
      ? Response.json({ total: 2 })
      : new Response(new Blob(["workbook"]));
  });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:report");
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <Reports />
      </QueryClientProvider>,
    ),
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  queryClient.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  requests.length = 0;
  downloads.length = 0;
});

async function change(select: HTMLSelectElement, value: string) {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function download(
  type: ReportType,
  year: number,
  region?: string,
  label: string = REPORT_TITLES[type],
  event?: string,
) {
  const button = [...document.querySelectorAll("button")].find(
    (el) => el.textContent?.trim() === label,
  );
  expect(button).toBeDefined();
  await act(async () => button!.click());
  expect(downloads.at(-1)).toBe(reportFilename(type, year, region, event));
  const url = requests
    .filter((r) => r.pathname.startsWith("/api/reports/"))
    .at(-1)!;
  expect(url.pathname).toBe("/api/reports/" + type);
  expect(url.searchParams.get("year")).toBe(String(year));
  return url.searchParams;
}

const districtLabel = "Ауданның немесе қаланың тізімін жүктеу";
const eventLabel = "Іс-шараның Excel есебін жүктеу";

it("keeps the province lists separate and always exports a single selected city or district", async () => {
  const details = document.querySelector(
    ".other-reports",
  ) as HTMLDetailsElement;
  expect(details.open).toBe(false);
  expect(requests.map((req) => req.pathname)).toEqual([
    "/api/payment-categories",
  ]);
  const districtSection = document.querySelector(
    '[aria-labelledby="district-reports"]',
  )!;
  const cities = districtSection.querySelector("select")!;
  const downloadButton = districtSection.querySelector("button")!;
  expect(cities.options).toHaveLength(8);
  expect(downloadButton.disabled).toBe(true);
  await change(
    document.querySelector('select[aria-label="Есеп жылы"]')!,
    "2025",
  );
  await change(cities, "Ақтау");
  const allDistrictPayments = await download(
    "mangystau-district",
    2025,
    "Ақтау",
    districtLabel,
  );
  expect(Object.fromEntries(allDistrictPayments)).toEqual({
    year: "2025",
    region: "Ақтау",
  });
  const kinds = districtSection.querySelectorAll("select")[1];
  expect([...kinds.options].map((option) => option.text)).toEqual([
    "Барлық төлемдер",
    "Көрме жарнасы",
  ]);
  await change(kinds, categoryId);
  const filtered = await download(
    "mangystau-district",
    2025,
    "Ақтау",
    districtLabel,
  );
  expect(Object.fromEntries(filtered)).toEqual({
    year: "2025",
    region: "Ақтау",
    paymentCategoryId: categoryId,
  });
  await change(cities, "Жаңаөзен");
  const nextDistrict = await download(
    "mangystau-district",
    2025,
    "Жаңаөзен",
    districtLabel,
  );
  expect(Object.fromEntries(nextDistrict)).toEqual({
    year: "2025",
    region: "Жаңаөзен",
  });
  expect(downloads.at(-1)).toContain("Жаңаөзен қаласы");

  const province = await download(
    "members",
    2025,
    undefined,
    MANGYSTAU_LIST_TITLE,
  );
  expect(Object.fromEntries(province)).toEqual({ year: "2025" });
  const income = await download("mangystau-oblast", 2025);
  expect(Object.fromEntries(income)).toEqual({ year: "2025" });
  const special = document.querySelector<HTMLSelectElement>(
    '[aria-labelledby="special-rosters"] select',
  )!;
  expect(special.value).toBe("");
  await change(special, "Ақтау");
  for (const type of ["awards", "urshyk", "international"] as const) {
    const params = await download(type, 2025, "Ақтау");
    expect(Object.fromEntries(params)).toEqual({
      year: "2025",
      region: "Ақтау",
    });
  }
  expect(document.body.textContent).not.toContain("Жынысы");
});

it("downloads the latest oblast workbook on each click for the same year", async () => {
  const year = Number(
    document.querySelector<HTMLSelectElement>('select[aria-label="Есеп жылы"]')!
      .value,
  );
  const path = `/api/reports/mangystau-oblast?year=${year}`;
  const fetchWorkbook = vi
    .fn()
    .mockResolvedValueOnce(new Response("first workbook"))
    .mockResolvedValueOnce(new Response("updated workbook"));
  vi.stubGlobal("fetch", fetchWorkbook);
  const createUrl = vi
    .mocked(URL.createObjectURL)
    .mockReturnValueOnce("blob:first")
    .mockReturnValueOnce("blob:updated");
  for (const version of ["first", "updated"]) {
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>(
          'button[aria-describedby="oblast-content"]',
        )!
        .click(),
    );
    const blob = createUrl.mock.lastCall![0] as Blob;
    expect(await blob.text()).toBe(`${version} workbook`);
    expect(downloads.at(-1)).toBe(reportFilename("mangystau-oblast", year));
    expect(
      vi.mocked(HTMLAnchorElement.prototype.click).mock.contexts.at(-1),
    ).toHaveProperty("href", `blob:${version}`);
  }
  expect(fetchWorkbook.mock.calls.map(([url]) => url)).toEqual([path, path]);
});

it("keeps all five previous exports in Басқа есептер and applies participant filters only to the two participant exports", async () => {
  await change(
    document.querySelector('select[aria-label="Есеп жылы"]')!,
    "2024",
  );
  const details = document.querySelector("details")!;
  expect(details.querySelector("summary")?.textContent).toBe("Басқа есептер");
  await act(async () => {
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
  });
  const region = details.querySelector<HTMLSelectElement>("select")!;
  await change(region, "Жаңаөзен");
  expect(
    requests.some(
      (url) =>
        url.pathname === "/api/participants" &&
        url.searchParams.get("region") === "Жаңаөзен",
    ),
  ).toBe(true);
  for (const type of [
    "members",
    "payments",
    "income",
    "expense",
    "financial",
  ] as const) {
    const params = await download(type, 2024, "Жаңаөзен");
    if (type === "members" || type === "payments")
      expect(params.get("region")).toBe("Жаңаөзен");
    else expect(Object.fromEntries(params)).toEqual({ year: "2024" });
  }
});

it("downloads one event by category with the event name and keeps district reports available when categories fail", async () => {
  const section = document.querySelector('[aria-labelledby="event-reports"]')!;
  const picker = section.querySelector("select")!;
  expect(section.querySelector("button")!.disabled).toBe(true);
  await change(picker, categoryId);
  const year = Number(
    document.querySelector<HTMLSelectElement>('select[aria-label="Есеп жылы"]')!
      .value,
  );
  const event = await download(
    "event-payments",
    year,
    undefined,
    eventLabel,
    "Көрме жарнасы",
  );
  expect(Object.fromEntries(event)).toEqual({
    year: String(year),
    paymentCategoryId: categoryId,
  });

  failCategories = true;
  await act(async () => {
    await queryClient.resetQueries({ queryKey: ["payment-categories"] });
  });
  const error = section.querySelector('[role="alert"]')!;
  expect(error.textContent).toContain("Төлем түрлері жүктелмеді");
  expect(picker.disabled).toBe(true);
  expect(picker.value).toBe("");
  await change(
    document.querySelector('[aria-labelledby="district-reports"] select')!,
    "Ақтау",
  );
  expect(
    Object.fromEntries(
      await download("mangystau-district", year, "Ақтау", districtLabel),
    ),
  ).toEqual({ year: String(year), region: "Ақтау" });
  failCategories = false;
  await act(async () => error.querySelector("button")!.click());
  expect(section.querySelector('[role="alert"]')).toBeNull();
  expect(picker.disabled).toBe(false);
});
