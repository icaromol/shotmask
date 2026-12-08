import {
  type BrowserContext,
  expect,
  type Request,
  test,
} from "@playwright/test";
import {
  imageHost,
  loadViaPicker,
  loadViaUrl,
  png,
  serveImages,
  urlLabel,
} from "./support";

const address = `${imageHost}/shots/my%20shot.png?v=2`;

test("typing an address and pressing Enter loads the image under the name from the path", async ({
  page,
  context,
}) => {
  await serveImages(context);
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.locator("canvas.preview")).toHaveAttribute("width", "96");
  await expect(page.locator("figcaption")).toHaveText("my shot.png");
});

test("the Load button works from the keyboard, and the editor takes a new address", async ({
  page,
  context,
}) => {
  await serveImages(context);
  await page.goto("/");
  await loadViaPicker(page, "first.png");
  await expect(page.locator("figcaption")).toHaveText("first.png");
  await page.getByLabel(urlLabel.en).fill(`${imageHost}/second.png`);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Load", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("figcaption")).toHaveText("second.png");
});

test("says honestly next to the field that the browser contacts the image's server directly", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.getByLabel(urlLabel.en);
  await expect(field).toHaveAccessibleDescription(
    /asks the image's own server for it, directly.*no proxy.*your IP address/,
  );
});

test("the request is one plain GET: no cookies, no referrer, no body", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "session", value: "s3cret", url: imageHost },
  ]);
  await serveImages(context);
  const outgoing: Request[] = [];
  context.on("request", (request) => {
    if (request.url().startsWith(imageHost)) outgoing.push(request);
  });
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.locator("canvas.preview")).toBeVisible();

  expect(outgoing).toHaveLength(1);
  const [request] = outgoing;
  expect(request?.method()).toBe("GET");
  expect(request?.postDataBuffer()).toBeNull();
  const headers = await request?.allHeaders();
  expect(headers).not.toHaveProperty("cookie");
  expect(headers).not.toHaveProperty("referer");
  expect(headers).not.toHaveProperty("authorization");
});

test("a server that does not allow it by CORS gets a clear message, and the app stays usable", async ({
  page,
  context,
}) => {
  await serveImages(context, { cors: false });
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.getByRole("alert")).toContainText(
    /not allow other websites to load it \(CORS\)\. Save the image .* file picker, drag and drop or paste/,
  );
  await expect(page.locator("canvas.preview")).toHaveCount(0);

  await loadViaPicker(page, "picked.png");
  await expect(page.locator("figcaption")).toHaveText("picked.png");
});

test("an HTTP error is reported with its status", async ({ page, context }) => {
  await context.route(/^https:\/\//, (route) =>
    route.fulfill({
      status: 404,
      headers: { "access-control-allow-origin": "*" },
      body: "missing",
    }),
  );
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.getByRole("alert")).toContainText("error (404)");
});

test("a response that is not an image shows the not-an-image message", async ({
  page,
  context,
}) => {
  await serveImages(context, {
    body: Buffer.from("<html>hello</html>"),
    type: "text/html",
  });
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.getByRole("alert")).toContainText(
    "did not return an image your browser can open",
  );
  await expect(page.locator("canvas.preview")).toHaveCount(0);
});

test("other schemes are refused with a clear message and no request", async ({
  page,
  context,
  baseURL,
}) => {
  const outgoing: string[] = [];
  context.on("request", (request) => {
    if (!request.url().startsWith(`${baseURL}/`)) {
      outgoing.push(request.url());
    }
  });
  await page.goto("/");
  for (const input of [
    "http://images.example.test/a.png",
    "data:image/png;base64,AAAA",
    "blob:https://images.example.test/1234",
    "file:///etc/passwd",
    "javascript:alert(1)",
  ]) {
    await loadViaUrl(page, input);
    await expect(page.getByRole("alert")).toHaveText(
      "Only https:// addresses can be loaded.",
    );
  }
  await loadViaUrl(page, "not a link");
  await expect(page.getByRole("alert")).toContainText("not a valid address");
  expect(outgoing).toEqual([]);
});

test("Cancel stops a load in flight without an error", async ({
  page,
  context,
}) => {
  await context.route(/^https:\/\//, () => new Promise<void>(() => {}));
  await page.goto("/");
  await loadViaUrl(page, address);
  await expect(page.getByText("Loading the image…")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Loading the image…")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Load", exact: true }),
  ).toBeEnabled();
});

const allow = { "access-control-allow-origin": "*" };

// page.route does not see the request a redirect leads to (it would go to the real network), so
// this test answers at the protocol level, where every request in the chain is paused.
test("a redirect is followed once: the second request goes to the redirect target and nothing else", async ({
  page,
}) => {
  await page.goto("/");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "https://*" }] });
  const requested: string[] = [];
  cdp.on("Fetch.requestPaused", (event) => {
    requested.push(event.request.url);
    const cors = { name: "access-control-allow-origin", value: "*" };
    const redirect = event.request.url === `${imageHost}/start.png`;
    void cdp.send("Fetch.fulfillRequest", {
      requestId: event.requestId,
      responseCode: redirect ? 302 : 200,
      responseHeaders: redirect
        ? [
            cors,
            { name: "location", value: "https://cdn.example.test/final.png" },
          ]
        : [cors, { name: "content-type", value: "image/png" }],
      body: redirect ? undefined : png.toString("base64"),
    });
  });
  await loadViaUrl(page, `${imageHost}/start.png`);
  await expect(page.locator("figcaption")).toHaveText("start.png");
  expect(requested).toEqual([
    `${imageHost}/start.png`,
    "https://cdn.example.test/final.png",
  ]);
});

// Holds the image response until released, to act while a load is in flight.
async function holdImages(context: BrowserContext) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route(/^https:\/\//, async (route) => {
    await gate;
    await route.fulfill({
      status: 200,
      headers: { ...allow, "content-type": "image/png" },
      body: png,
    });
  });
  return release;
}

test("a file loaded while an address is loading wins, and the late address result is dropped", async ({
  page,
  context,
}) => {
  const release = await holdImages(context);
  await page.goto("/");
  await loadViaPicker(page, "first.png");
  await expect(page.locator("figcaption")).toHaveText("first.png");

  await loadViaUrl(page, `${imageHost}/late.png`);
  await expect(page.getByText("Loading the image…")).toBeVisible();
  await loadViaPicker(page, "second.png");
  await expect(page.locator("figcaption")).toHaveText("second.png");
  await expect(page.getByText("Loading the image…")).toHaveCount(0);

  release();
  await page.waitForTimeout(500);
  await expect(page.locator("figcaption")).toHaveText("second.png");
});

test("a file loaded on the landing while an address is loading is not replaced", async ({
  page,
  context,
}) => {
  const release = await holdImages(context);
  await page.goto("/");
  await loadViaUrl(page, `${imageHost}/late.png`);
  await expect(page.getByText("Loading the image…")).toBeVisible();
  await loadViaPicker(page, "picked.png");
  await expect(page.locator("figcaption")).toHaveText("picked.png");

  release();
  await page.waitForTimeout(500);
  await expect(page.locator("figcaption")).toHaveText("picked.png");
});

test("an address error is gone after a later file load, so only one alert shows", async ({
  page,
}) => {
  await page.goto("/");
  await loadViaPicker(page, "first.png");
  await expect(page.locator("figcaption")).toHaveText("first.png");
  await loadViaUrl(page, "http://images.example.test/a.png");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await loadViaPicker(page, "second.png");
  await expect(page.locator("figcaption")).toHaveText("second.png");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("after Cancel with the keyboard, focus is back on the address field", async ({
  page,
  context,
}) => {
  const release = await holdImages(context);
  await page.goto("/");
  await loadViaUrl(page, address);
  const cancel = page.getByRole("button", { name: "Cancel" });
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(cancel).toHaveCount(0);
  await expect(page.getByLabel(urlLabel.en)).toBeFocused();
  release();
});

test("when the address field code cannot load, a message says so", async ({
  page,
}) => {
  await page.route("**/assets/url/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText(
    "The address field could not load. Reload the page, or use the file picker, drag and drop or paste.",
  );
  await loadViaPicker(page, "picked.png");
  await expect(page.locator("figcaption")).toHaveText("picked.png");
});

test.describe("pt-BR", () => {
  test.use({ locale: "pt-BR" });

  test("loads by address and shows the CORS message in Portuguese", async ({
    page,
    context,
  }) => {
    await serveImages(context);
    await page.goto("/");
    await loadViaUrl(page, address, "pt-BR");
    await expect(page.locator("figcaption")).toHaveText("my shot.png");

    await context.unroute(/^https:\/\//);
    await serveImages(context, { cors: false });
    await loadViaUrl(page, `${imageHost}/other.png`, "pt-BR");
    await expect(page.getByRole("alert")).toContainText(
      "não permitir que outros sites a carreguem (CORS)",
    );
  });
});
