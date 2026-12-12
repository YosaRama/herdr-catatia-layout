// Edits the folders over the space rows: name, icon (an emoji or an image path) and the
// path rule it collects. Also makes a new one, deletes a folder, or hides one that the
// path itself made. Saved in ~/.config/herdr-space-folders.json, which the sidebar reads
// again every few seconds.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { props, closeOverlay, theme, exec } from "herdr";

const FILE = "~/.config/herdr-space-folders.json";

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "folder";

async function readConfig() {
  const r = await exec("sh", ["-c", `cat ${FILE} 2>/dev/null`]);
  try { return JSON.parse(r.stdout) ?? {}; } catch { return {}; }
}

async function writeConfig(d) {
  await exec("sh", ["-c", `printf '%s\\n' "$1" > ${FILE}`, "sh", JSON.stringify({ ...d, at: Date.now() })]);
}

export default class FolderEdit extends View {
  init(_props, cx) {
    const p = props() ?? {};
    this.fresh = p.mode === "new";
    this.nameText = this.fresh ? "" : (p.name ?? "");
    this.iconText = this.fresh ? "" : (p.icon ?? "");
    this.pathText = this.fresh ? (p.path ?? "") : (p.match ?? p.path ?? "");
    this.name = InputState.new({ value: this.nameText });
    this.icon = InputState.new({ value: this.iconText, placeholder: "e.g. 🙏 or ~/logo.png" });
    this.path = InputState.new({ value: this.pathText, placeholder: "e.g. ~/Documents/PROJECT/Prayer365 (optional)" });
    this.parentText = this.fresh ? (p.parent ?? "") : (p.parent ?? "");
    this.parent = InputState.new({ value: this.parentText, placeholder: "folder name to nest under (optional)" });
    this.parent.on("change", (_e, cx) => { this.parentText = this.parent.value(); cx.notify(); });
    this.name.on("change", (_e, cx) => { this.nameText = this.name.value(); cx.notify(); });
    this.icon.on("change", (_e, cx) => { this.iconText = this.icon.value(); cx.notify(); });
    this.path.on("change", (_e, cx) => { this.pathText = this.path.value(); cx.notify(); });
    this.name.on("submit", () => this.submit());
    this.icon.on("submit", () => this.submit());
    this.parent.on("submit", () => this.submit());
    this.path.on("submit", () => this.submit());
    this.name.focus();
    cx.timer.after(300, () => this.name.focus());
    this.handle = cx.focus_handle();
  }

  // Writes first, closes after: a closed overlay's script stops, so a write started
  // afterwards would never land (the bug that made Save and Delete do nothing).
  async persist(next) {
    const d = await readConfig();
    const out = next(d);
    const r = await exec("sh", ["-c", `printf '%s\\n' "$1" > ${FILE}`, "sh", JSON.stringify({ ...out, at: Date.now() })]);
    await exec("sh", ["-c", `echo "save code=${r?.code} err=${r?.stderr ?? ""} list=${(out.list ?? []).length} hidden=${(out.hidden ?? []).length}" >> /tmp/folder-edit.log`]).catch(() => null);
  }

  async submit() {
    const p = props();
    const name = this.nameText.trim();
    const icon = this.iconText.trim();
    const rule = this.pathText.trim();
    try {
      await this.persist((d) => {
        const list = [...(d.list ?? [])];
        // A parent is typed as the folder's name; it becomes that folder's id.
        const wanted = this.parentText.trim().toLowerCase();
        const parent = !wanted ? undefined
          : (list.find((f) => f.id === wanted)?.id ?? list.find((f) => (f.name ?? "").toLowerCase() === wanted)?.id ?? wanted);
        if (this.fresh) {
          if (!name) return d;
          const id = slug(name);
          if (!list.some((f) => f.id === id)) list.push({ id, name, icon, path: rule, match: rule, ...(parent ? { parent } : {}) });
          return { ...d, list };
        }
        const at = list.findIndex((f) => f.id === p.id);
        const base = at >= 0 ? list[at] : { id: p.id, name: p.name ?? "" };
        const next = { ...base, name: name || base.name, icon, path: rule || base.path, match: rule || base.match, parent };
        if (at >= 0) list[at] = next; else list.push(next);
        // A folder the path made becomes a real entry once it is edited here.
        const hidden = (d.hidden ?? []).filter((id) => id !== p.id);
        return { ...d, hidden, list };
      });
    } catch {}
    closeOverlay(p.overlay);
  }

  async remove() {
    const p = props();
    try {
      await this.persist((d) => {
        const list = (d.list ?? []).filter((f) => f.id !== p.id);
        const auto = String(p.id ?? "").startsWith("auto:");
        // A path-made folder also stays hidden, so the path cannot bring it back.
        return auto ? { ...d, list, hidden: [...new Set([...(d.hidden ?? []), p.id])] } : { ...d, list };
      });
    } catch {}
    closeOverlay(p.overlay);
  }

  key(e, cx) {
    if (e.key === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); }
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const label = (text) => div().pt(12).pb(6).text_size(11.5).text_color(t.dim).child(text);
    const button = (id, text, kind, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(kind === "primary" ? t.solid : t.input).bg(kind === "primary" ? t.solid : t.raised)
      .text_color(kind === "primary" ? t.solid_foreground : kind === "danger" ? t.ansi1 : t.foreground)
      .text_size(12.5).font_medium().cursor_pointer().hover((s) => s.opacity(0.88)).on_click(action).child(text);
    return v_flex().id("folder-edit").track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      .w_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().child(this.fresh ? "New folder" : "Edit folder"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(label("Name"))
      .child(Input.new(this.name).h(34).px(10).rounded(9).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(label("Icon (emoji or image path)"))
      .child(Input.new(this.icon).h(34).px(10).rounded(9).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(label("Collects spaces from (path or rule)"))
      .child(Input.new(this.path).h(34).px(10).rounded(9).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(label("Inside folder (name, optional)"))
      .child(Input.new(this.parent).h(34).px(10).rounded(9).border_1().border_color(t.input).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(h_flex().pt(18).gap(8).items_center()
        .when(!this.fresh, (el) => el.child(button("fe-delete", "Delete", "danger", () => this.remove())))
        .child(div().flex_1())
        .child(button("fe-cancel", "Cancel", "plain", () => closeOverlay(p.overlay)))
        .child(button("fe-save", "Save", "primary", () => this.submit())));
  }
}
