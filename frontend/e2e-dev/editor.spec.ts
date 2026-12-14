import { expect, test } from "@playwright/test";

test("corpus fields synchronize, navigate and survive locale changes", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/prototype.html");
  const editor = page.getByRole("textbox", { name: "Редагований документ" });
  const originalEditor = await editor.elementHandle();
  await expect(page.locator(".document-field")).toHaveCount(5);
  const clients = page.getByRole("textbox", {
    name: "Значення поля: ПІБ клієнта",
    exact: true,
  });
  await expect(clients).toHaveCount(2);
  await clients.first().fill("Ґанна Їжак");
  await expect(clients.nth(1)).toHaveValue("Ґанна Їжак");
  await expect(
    page.locator('.document-field[data-field-key="ПІБ_КЛІЄНТА"]').first(),
  ).toHaveText("Ґанна Їжак");
  await page
    .getByRole("button", { name: "Перейти до поля: ПІБ клієнта", exact: true })
    .last()
    .click();
  await expect(editor).toBeFocused();
  await page.keyboard.insertText("Єва Ільїна");
  await expect(clients.first()).toHaveValue("Єва Ільїна");
  await expect(clients.last()).toHaveValue("Єва Ільїна");

  await page.getByRole("textbox", { name: "Назва нового поля" }).fill("Пошта");
  const email = page
    .locator(".document-canvas td p")
    .filter({ hasText: "{{ЕЛЕКТРОННА_ПОШТА}}" });
  // Keep the cell clear of the viewport edge and wait for the real caret
  // before extending the selection across its styled text runs.
  await email.evaluate(cell => cell.scrollIntoView({ block: "center" }));
  await email.click();
  await expect(editor).toBeFocused();
  await page.keyboard.press("Home", { delay: 30 });
  await expect.poll(() => email.evaluate(cell => {
    const selection = window.getSelection()!;
    return selection.isCollapsed && cell.contains(selection.anchorNode) && selection.anchorOffset === 0;
  })).toBe(true);
  await page.keyboard.press("Shift+End", { delay: 30 });
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(
    "{{ЕЛЕКТРОННА_ПОШТА}}",
  );
  await page
    .getByRole("button", { name: "Створити поле з виділення", exact: true })
    .click();
  expect(errors).toEqual([]);
  const mail = page.getByRole("textbox", {
    name: "Значення поля: Пошта",
    exact: true,
  });
  await expect(mail).toHaveValue("{{ЕЛЕКТРОННА_ПОШТА}}");
  await page.getByText("Перевірка полів", { exact: true }).click();
  await page.getByRole("combobox", { name: "Показати", exact: true }).selectOption("accepted");
  const manualReview = page.getByRole("article", { name: "Пропозиція поля: Пошта", exact: true });
  await page.getByRole("button", { name: "Прибрати поле: Пошта", exact: true }).click();
  await expect(manualReview.getByRole("button", { name: "Перейти до місця", exact: true })).toBeDisabled();
  await expect(mail).toHaveCount(0);
  await page.getByRole("button", { name: "Скасувати", exact: true }).click();
  await expect(mail).toHaveValue("{{ЕЛЕКТРОННА_ПОШТА}}");
  await expect(manualReview.getByRole("button", { name: "Перейти до місця", exact: true })).toBeEnabled();
  await page.getByText("Перевірка полів", { exact: true }).click();
  await mail.fill("їжак@example.test");
  await expect(
    page.locator(".document-field").filter({ hasText: "їжак@example.test" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Editable document" }),
  ).toBeVisible();
  expect(await originalEditor!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(
    page.getByRole("textbox", { name: "Field value: Пошта", exact: true }),
  ).toHaveValue("їжак@example.test");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Field value: Пошта", exact: true }),
  ).toHaveValue("{{ЕЛЕКТРОННА_ПОШТА}}");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Field value: Пошта", exact: true }),
  ).toHaveValue("їжак@example.test");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export DOCX", exact: true }).click();
  await (await download).saveAs("/tmp/fillable-dev-results/created-field.docx");
  await page.getByRole("button", { name: "Reopen exported DOCX", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Field value: Пошта", exact: true })).toHaveValue("їжак@example.test");
  await expect(page.locator(".document-field")).toHaveCount(6);
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "/tmp/fillable-dev-results/editor-desktop.png",
    fullPage: true,
  });
});

test("surrounding edits, control removal and undo survive DOCX export and reopen", async ({
  page,
}) => {
  await page.goto("/prototype.html");
  await page.getByRole("button", { name: "English", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Editable document" });
  await expect(editor).toBeVisible();
  const downloadOriginal = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export DOCX", exact: true }).click();
  await (
    await downloadOriginal
  ).saveAs("/tmp/fillable-dev-results/unchanged.docx");
  const firstParagraph = editor
    .locator('section[data-part="word/document.xml"] > p')
    .first();
  await firstParagraph.click();
  await page.keyboard.press("Home");
  await page.keyboard.insertText("Ґанна — ");
  await page.keyboard.press("Enter");
  const clients = page.getByRole("textbox", {
    name: "Field value: ПІБ клієнта",
    exact: true,
  });
  await clients.first().fill("Єва Їжак");
  await expect(clients.last()).toHaveValue("Єва Їжак");
  const remove = page.getByRole("button", {
    name: "Remove field: ПІБ клієнта",
    exact: true,
  });
  await remove.first().click();
  await expect(clients).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(clients).toHaveCount(2);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(clients).toHaveCount(1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export DOCX", exact: true }).click();
  await (await download).saveAs("/tmp/fillable-dev-results/edited.docx");
  await page
    .getByRole("button", { name: "Reopen exported DOCX", exact: true })
    .click();
  await expect(clients).toHaveCount(1);
  await expect(clients).toHaveValue("Єва Їжак");
  await expect(editor).toContainText("Ґанна — ");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({
    path: "/tmp/fillable-dev-results/reopened-desktop.png",
    fullPage: true,
  });
});

test("undo restores conflicting native values when one already matched the shared edit", async ({ page }) => {
  // Synthetic initial working draft; keep the retained source package unchanged.
  await page.route("**/api/prototype", async route => {
    const response = await route.fetch();
    const body = await response.json();
    type ProofNode = { type: string; attrs?: { key?: string }; content?: ProofNode[]; text?: string };
    const stack: ProofNode[] = [body.model];
    let seen = 0;
    while (stack.length) {
      const node = stack.pop()!;
      if (node.type === "field" && node.attrs?.key === "ПІБ_КЛІЄНТА" && ++seen === 2)
        node.content = [{ ...node.content![0], text: "Інше початкове імʼя" }];
      stack.push(...(node.content ?? []));
    }
    expect(seen).toBe(2);
    await route.fulfill({ response, json: body });
  });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/prototype.html");
  const clients = page.getByRole("textbox", { name: "Значення поля: ПІБ клієнта", exact: true });
  await expect(clients).toHaveCount(2);
  const first = await clients.first().inputValue(), second = await clients.last().inputValue();
  expect(first).not.toBe(second);
  await clients.last().fill(first);
  await expect(clients.last()).toHaveValue(first);
  await page.getByRole("button", { name: "Скасувати", exact: true }).click();
  await expect(clients.first()).toHaveValue(first);
  await expect(clients.last()).toHaveValue(second);
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  const english = page.getByRole("textbox", { name: "Field value: ПІБ клієнта", exact: true });
  await expect(english.first()).toHaveValue(first);
  await expect(english.last()).toHaveValue(first);
  expect(errors).toEqual([]);
});

test("multiline and long Unicode values synchronize both ways and reopen through the Python exporter", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/prototype.html");
  const clients = page.getByRole("textbox", { name: "Значення поля: ПІБ клієнта", exact: true });
  const first = "Ґанна Їжак\nЄва\t🙂", direct = "Ілля Ґудзик\nЇжак\t🙂";
  await clients.first().fill(first);
  await expect(clients.last()).toHaveValue(first);
  await page.getByRole("button", { name: "Перейти до поля: ПІБ клієнта", exact: true }).last().click();
  await page.keyboard.insertText(direct);
  await expect(clients.first()).toHaveValue(direct);
  await expect(clients.last()).toHaveValue(direct);
  await page.getByRole("button", { name: "Скасувати", exact: true }).click();
  await expect(clients.first()).toHaveValue(first);
  await page.getByRole("button", { name: "Повторити", exact: true }).click();
  const organization = page.getByRole("textbox", { name: "Значення поля: Організація", exact: true });
  const invalid = "🙂".repeat(65537);
  await organization.fill(invalid);
  await expect(organization).toHaveValue(invalid);
  await expect(organization).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Експортувати DOCX", exact: true })).toBeDisabled();
  const long = "Їжак і Ґудзик 🙂 — контактний зв’язок. ".repeat(100);
  await organization.fill(long);
  await expect(organization).not.toHaveAttribute("aria-invalid");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Field value: Організація", exact: true })).toHaveValue(long);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export DOCX", exact: true }).click();
  await (await download).saveAs("/tmp/fillable-dev-results/multiline.docx");
  await page.getByRole("button", { name: "Reopen exported DOCX", exact: true }).click();
  const reopened = page.getByRole("textbox", { name: "Field value: ПІБ клієнта", exact: true });
  await expect(reopened.first()).toHaveValue(direct);
  await expect(reopened.last()).toHaveValue(direct);
  await expect(page.getByRole("textbox", { name: "Field value: Організація", exact: true })).toHaveValue(long);
  expect(errors).toEqual([]);
});
