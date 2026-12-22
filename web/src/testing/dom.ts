/**
 * A page for React, in a repo whose tests have no DOM: elements, their text and their events, and nothing about how
 * they look. React keeps a field's text here for the same reason as in a browser: the field is still the same one.
 */
class FakeNode extends EventTarget {
  readonly childNodes: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  readonly namespaceURI = "http://www.w3.org/1999/xhtml";
  readonly style = { setProperty: () => undefined };
  readonly attributes = new Map<string, string>();
  data = "";

  readonly nodeType: number;
  readonly nodeName: string;
  readonly ownerDocument: object;

  constructor(nodeType: number, nodeName: string, ownerDocument: object) {
    super();
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
  }

  get tagName(): string {
    return this.nodeName;
  }
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): FakeNode | null {
    return this.childNodes.at(-1) ?? null;
  }
  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  get textContent(): string {
    return this.data + this.childNodes.map((child) => child.textContent).join("");
  }
  set textContent(text: string) {
    this.childNodes.splice(0);
    this.data = text;
  }
  set nodeValue(text: string) {
    this.data = text;
  }

  insertBefore(child: FakeNode, before: FakeNode | null): FakeNode {
    child.parentNode?.removeChild(child);
    const at = before === null ? this.childNodes.length : this.childNodes.indexOf(before);
    this.childNodes.splice(at, 0, child);
    child.parentNode = this;
    return child;
  }
  appendChild(child: FakeNode): FakeNode {
    return this.insertBefore(child, null);
  }
  removeChild(child: FakeNode): FakeNode {
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  contains(node: FakeNode | null): boolean {
    return node !== null && (node === this || this.contains(node.parentNode));
  }
  focus(): void {}
  select(): void {}

  *all(): Generator<FakeNode> {
    yield this;
    for (const child of this.childNodes) yield* child.all();
  }
}

/** React watches `value` on the class, to tell what somebody typed from what it wrote itself. */
class FakeField extends FakeNode {
  type = "text";
  #value = "";
  get value(): string {
    return this.#value;
  }
  set value(value: string) {
    this.#value = String(value);
  }
}

/** One page: the document and the root that React draws in, and what a person does with it. */
export function createPage() {
  const document = Object.assign(new EventTarget(), {
    nodeType: 9,
    visibilityState: "visible",
    title: "",
    // React looks for this when it is loaded, to know that the browser tells it about typing.
    oninput: null,
    createElement: (name: string): FakeNode =>
      new (name === "input" ? FakeField : FakeNode)(1, name.toUpperCase(), document),
    createElementNS: (_: string, name: string): FakeNode => new FakeNode(1, name, document),
    createTextNode: (text: string): FakeNode => Object.assign(new FakeNode(3, "#text", document), { data: text }),
  });
  const root = document.createElement("div");
  const elements = (name: string) => [...root.all()].filter((element) => element.nodeName === name);

  /** React listens on the root and finds the element by the event's target. */
  function fire(type: string, target: FakeNode): void {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    root.dispatchEvent(event);
  }

  function field(at: number): FakeField {
    const found = elements("INPUT")[at];
    if (!(found instanceof FakeField)) throw new Error(`The page has no field ${at}.`);
    return found;
  }

  return {
    document,
    root,
    text: () => root.textContent,
    typed: (at = 0) => field(at).value,
    type(text: string, at = 0): void {
      Object.getOwnPropertyDescriptor(FakeField.prototype, "value")?.set?.call(field(at), text);
      fire("input", field(at));
    },
    has: (button: string) => elements("BUTTON").some((element) => element.textContent === button),
    press(label: string): void {
      const button = elements("BUTTON").find((element) => element.textContent === label);
      if (button === undefined) throw new Error(`The page has no button "${label}".`);
      fire("click", button);
      if (button.attributes.get("type") === "submit") fire("submit", elements("FORM")[0] ?? button);
    },
  };
}
