import { expect, test } from "@playwright/test";
import { login, restoreSqliteSnapshot, screenshot } from "../util-test";

test.describe("Status Page", () => {
    test.beforeEach(async ({ page }) => {
        await restoreSqliteSnapshot(page);
    });

    test("create and edit", async ({ page }, testInfo) => {
        test.setTimeout(60000); // Keep the timeout increase for stability

        // Monitor
        const monitorName = "Monitor for Status Page";
        const tagName = "Client";
        const tagValue = "Acme Inc";
        const tagName2 = "Project"; // Add second tag name
        const tagValue2 = "Phoenix"; // Add second tag value
        const monitorUrl = "https://www.example.com/status";
        const monitorCustomUrl = "https://www.example.com";

        // Status Page
        const footerText = "This is footer text.";
        const refreshInterval = 30;
        const theme = "dark";
        const customCss = "body { background: rgb(0, 128, 128) !important; }";
        const descriptionText = "This is an example status page.";
        const incidentTitle = "Example Outage Incident";
        const incidentContent = "Sample incident message.";
        const groupName = "Example Group 1";

        // Set up a monitor that can be added to the Status Page
        await page.goto("./add");
        await login(page);
        await expect(page.getByTestId("monitor-type-select")).toBeVisible();
        await page.getByTestId("monitor-type-select").selectOption("http");
        await page.getByTestId("friendly-name-input").fill(monitorName);
        await page.getByTestId("url-input").fill(monitorUrl);

        // Modified tag section to add multiple tags
        await page.getByTestId("add-tag-button").click();
        await page.getByTestId("tag-name-input").fill(tagName);
        await page.getByTestId("tag-value-input").fill(tagValue);
        await page.getByTestId("tag-color-select").click(); // Vue-Multiselect component
        await page.getByTestId("tag-color-select").getByRole("option", { name: "Orange" }).click();

        // Add another tag instead of submitting directly
        await page.getByRole("button", { name: "Add Another Tag" }).click();

        // Add second tag
        await page.getByTestId("tag-name-input").fill(tagName2);
        await page.getByTestId("tag-value-input").fill(tagValue2);
        await page.getByTestId("tag-color-select").click();
        await page.getByTestId("tag-color-select").getByRole("option", { name: "Blue" }).click();

        // Submit both tags
        await page.getByTestId("add-tags-final-button").click();

        await page.getByTestId("save-button").click();
        await page.waitForURL("/dashboard/*"); // wait for the monitor to be created

        // Create a new status page
        await page.goto("./add-status-page");
        await screenshot(testInfo, page);

        await page.getByTestId("name-input").fill("Example");
        await page.getByTestId("slug-input").fill("example");
        await page.getByTestId("submit-button").click();
        await page.waitForURL("/status/example?edit"); // wait for the page to be created

        // Fill in some details
        await page.getByTestId("description-input").fill(descriptionText);
        await page.getByTestId("footer-text-input").fill(footerText);
        await page.getByTestId("refresh-interval-input").fill(String(refreshInterval));
        await page.getByTestId("theme-select").selectOption(theme);
        await page.getByTestId("show-tags-checkbox").uncheck();
        await page.getByTestId("show-certificate-expiry-checkbox").uncheck();
        // SkillHiive: no analytics fields and no "Show Powered By" toggle
        await expect(page.getByTestId("analytics-type-select")).toHaveCount(0);
        await expect(page.getByTestId("show-powered-by-checkbox")).toHaveCount(0);
        await page.getByTestId("custom-css-input").getByTestId("textarea").fill(customCss); // Prism

        // Add an incident
        await page.getByTestId("create-incident-button").click();
        await page.getByTestId("incident-title").isEditable();
        await page.getByTestId("incident-title").fill(incidentTitle);
        await page.getByTestId("incident-content-editable").fill(incidentContent);
        await page.getByTestId("post-incident-button").click();

        // Add a group
        await page.getByTestId("add-group-button").click();
        await page.getByTestId("group-name").isEditable();
        await page.getByTestId("group-name").fill(groupName);

        // Add the monitor
        await page.getByTestId("monitor-select").click(); // Vue-Multiselect component
        await page.getByTestId("monitor-select").getByRole("option", { name: monitorName }).click();
        await expect(page.getByTestId("monitor")).toHaveCount(1);
        await expect(page.getByTestId("monitor-name")).toContainText(monitorName);
        await expect(page.getByTestId("monitor-name")).not.toHaveAttribute("href");

        // Set public url on
        await page.getByTestId("monitor-settings").click();
        await page.getByTestId("show-clickable-link").check();
        await page.getByTestId("custom-url-input").fill(monitorCustomUrl);
        await page.getByTestId("monitor-settings-close").click();

        // Save the changes
        await screenshot(testInfo, page);
        await page.getByTestId("save-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(0);

        // Ensure changes are visible
        await expect(page.getByTestId("incident")).toHaveCount(1);
        await expect(page.getByTestId("incident-title")).toContainText(incidentTitle);
        await expect(page.getByTestId("incident-content")).toContainText(incidentContent);
        await expect(page.getByTestId("group-name")).toContainText(groupName);

        // SkillHiive: the credit line is always shown
        await expect(page.getByTestId("powered-by")).toContainText("Built on Uptime Kuma");

        // SkillHiive: a public row never links out, even with a clickable link set
        await expect(page.getByTestId("monitor-name")).toContainText(monitorName);
        await expect(page.getByTestId("monitor-name")).not.toHaveAttribute("href");

        // SkillHiive: no refresh countdown
        await expect(page.getByTestId("update-countdown-text")).toHaveCount(0);

        await expect(page.locator("body")).toHaveClass(theme);

        const backgroundColor = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
        expect(backgroundColor).toEqual("rgb(0, 128, 128)");

        await screenshot(testInfo, page);

        // Flip the "Show Tags" switch: the public row stays a dot, a name, a bar and a figure
        await page.getByTestId("edit-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(1);
        await page.getByTestId("show-tags-checkbox").setChecked(true);
        await page.getByTestId("save-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(0);
        await expect(page.getByTestId("monitor-tag")).toHaveCount(0);

        await screenshot(testInfo, page);
    });

    test("public page sends nothing anywhere and stores nothing", async ({ page, context }) => {
        test.setTimeout(60000);

        await page.goto("./add-status-page");
        await login(page);
        await page.getByTestId("name-input").fill("Quiet");
        await page.getByTestId("slug-input").fill("quiet");
        await page.getByTestId("submit-button").click();
        await page.waitForURL("/status/quiet?edit");
        await page.getByTestId("save-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(0);

        // A visitor: no session, nothing stored
        await context.clearCookies();
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
        });

        const hosts = new Set();
        page.on("request", (request) => hosts.add(new URL(request.url()).host));

        await page.goto("./status/quiet");
        await expect(page.getByTestId("overall-state")).toBeVisible();
        await page.waitForTimeout(1000);

        const origin = new URL(page.url()).host;
        expect([...hosts].filter((host) => host && host !== origin)).toEqual([]);

        const stored = await page.evaluate(async () => ({
            local: Object.keys(localStorage),
            session: Object.keys(sessionStorage),
            cookie: document.cookie,
            workers: (await navigator.serviceWorker.getRegistrations()).length,
        }));
        expect(stored).toEqual({ local: [], session: [], cookie: "", workers: 0 });
    });

    // @todo Test certificate expiry
    // @todo Test domain names

    test("RSS feed escapes malicious monitor names", async ({ page }, testInfo) => {
        test.setTimeout(60000);

        // Test various XSS payloads in monitor names
        const maliciousMonitorName1 = "<script>alert(1)</script>";
        const maliciousMonitorName2 = "x</title><script>alert(document.domain)</script><title>";
        const normalMonitorName = "Production API Server";

        await page.goto("./add");
        await login(page);

        // Create first monitor with script tag payload
        await expect(page.getByTestId("monitor-type-select")).toBeVisible();
        await page.getByTestId("monitor-type-select").selectOption("http");
        await page.getByTestId("friendly-name-input").fill(maliciousMonitorName1);
        await page.getByTestId("url-input").fill("https://malicious1.example.com");
        await page.getByTestId("save-button").click();
        await page.waitForURL("/dashboard/*");

        // Create second monitor with title breakout payload
        await page.goto("./add");
        await page.getByTestId("monitor-type-select").selectOption("http");
        await page.getByTestId("friendly-name-input").fill(maliciousMonitorName2);
        await page.getByTestId("url-input").fill("https://malicious2.example.com");
        await page.getByTestId("save-button").click();
        await page.waitForURL("/dashboard/*");

        // Create third monitor with normal name
        await page.goto("./add");
        await page.getByTestId("monitor-type-select").selectOption("http");
        await page.getByTestId("friendly-name-input").fill(normalMonitorName);
        await page.getByTestId("url-input").fill("https://normal.example.com");
        await page.getByTestId("save-button").click();
        await page.waitForURL("/dashboard/*");

        // Create a status page
        await page.goto("./add-status-page");
        await page.getByTestId("name-input").fill("Security Test");
        await page.getByTestId("slug-input").fill("security-test");
        await page.getByTestId("submit-button").click();
        await page.waitForURL("/status/security-test?edit");

        // Add a group and all monitors
        await page.getByTestId("add-group-button").click();
        await page.getByTestId("group-name").fill("Test Group");

        // Add all three monitors
        await page.getByTestId("monitor-select").click();
        await page.getByTestId("monitor-select").getByRole("option", { name: maliciousMonitorName1 }).click();
        await page.getByTestId("monitor-select").click();
        await page.getByTestId("monitor-select").getByRole("option", { name: maliciousMonitorName2 }).click();
        await page.getByTestId("monitor-select").click();
        await page.getByTestId("monitor-select").getByRole("option", { name: normalMonitorName }).click();

        await page.getByTestId("save-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(0);

        // Fetch the RSS feed
        const rssResponse = await page.request.get("/status/security-test/rss");
        expect(rssResponse.status()).toBe(200);
        expect(rssResponse.headers()["content-type"]).toBe("application/rss+xml; charset=utf-8");
        expect(rssResponse.ok()).toBeTruthy();

        const rssContent = await rssResponse.text();

        // Attach RSS content for inspection
        await testInfo.attach("rss-feed.xml", {
            body: rssContent,
            contentType: "application/xml",
        });

        // Verify all payloads are escaped using CDATA
        expect(rssContent).toContain(`<title><![CDATA[${maliciousMonitorName1} is down]]></title>`);
        expect(rssContent).toContain(`<title><![CDATA[${maliciousMonitorName2} is down]]></title>`);
        expect(rssContent).toContain(`<title><![CDATA[${normalMonitorName} is down]]></title>`);

        // Verify RSS feed structure is valid
        expect(rssContent).toContain('<?xml version="1.0"');
        expect(rssContent).toContain("<rss");
        expect(rssContent).toContain("</rss>");

        // Verify RSS feed uses status page title as fallback (from issue #6217)
        expect(rssContent).toContain("<title>Security Test</title>"); // SkillHiive: plain feed title

        // Verify RSS link uses the correct domain (not localhost hardcoded)
        expect(rssContent).toMatch(/<link>https?:\/\/[^<]+\/status\/security-test<\/link>/);

        // Test custom RSS title functionality
        const customRssTitle = "Custom RSS Feed Title";
        await page.getByTestId("edit-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(1);
        await page.getByTestId("rss-title-input").fill(customRssTitle);
        await page.getByTestId("save-button").click();
        await expect(page.getByTestId("edit-sidebar")).toHaveCount(0);

        // Fetch RSS feed again - retry until custom title appears (DB write may not be committed yet)
        let rssContentCustom;
        for (let i = 0; i < 10; i++) {
            const rssResponseCustom = await page.request.get("/status/security-test/rss");
            expect(rssResponseCustom.status()).toBe(200);
            rssContentCustom = await rssResponseCustom.text();
            if (rssContentCustom.includes(`<title>${customRssTitle}</title>`)) {
                break;
            }
            await page.waitForTimeout(500);
        }

        // Verify RSS feed uses custom title
        expect(rssContentCustom).toContain(`<title>${customRssTitle}</title>`);

        await testInfo.attach("rss-feed-custom-title.xml", {
            body: rssContentCustom,
            contentType: "application/xml",
        });

        await screenshot(testInfo, page);
    });
});
