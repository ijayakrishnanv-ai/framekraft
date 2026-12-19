/**
 * Framekraft runtime — the form primitive.
 *
 * A form is state a prop owns, not state the kernel knows about. Typing must
 * not re-run the decision: the panel is already placed, and a keystroke is not
 * a layout fact. So the form lives beside the stage, re-renders only its own
 * panel through `ctx.refresh()`, and never touches intent, topology or context.
 *
 * The caret rule is the one that matters: a controlled input writes the DOM
 * `value` property, and only when it differs. Writing on echo is what puts the
 * cursor at the end of the field on every keystroke, which is the bug every
 * hand-rolled form ships with.
 */

export type FieldErrors<V> = Partial<Record<keyof V, string>>;

export interface FormOptions<V extends Record<string, unknown>> {
  initial: V;
  /** Runs on every change and on submit; return one message per bad field. */
  validate?: (values: V) => FieldErrors<V>;
  /** Called only when validation passes. May be async. */
  onSubmit?: (values: V) => void | Promise<void>;
}

export interface FormHandle<V extends Record<string, unknown>> {
  values(): V;
  errors(): FieldErrors<V>;
  /** Fields the user has touched — errors are not shown before that. */
  touched(): Partial<Record<keyof V, boolean>>;
  set<K extends keyof V>(name: K, value: V[K]): void;
  touch(name: keyof V): void;
  /** Validates, then submits. Resolves false when validation blocks it. */
  submit(): Promise<boolean>;
  reset(): void;
  /** Notified on any change — a prop uses this to re-render itself. */
  subscribe(listener: () => void): () => void;
  destroy(): void;
}

const hasErrors = <V extends Record<string, unknown>>(errors: FieldErrors<V>) =>
  Object.values(errors).some(Boolean);

export function createForm<V extends Record<string, unknown>>(options: FormOptions<V>): FormHandle<V> {
  let values: V = { ...options.initial };
  let touched: Partial<Record<keyof V, boolean>> = {};
  let errors: FieldErrors<V> = options.validate ? options.validate(values) : {};
  let submitting = false;
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of [...listeners]) listener();
  };

  const revalidate = () => {
    errors = options.validate ? options.validate(values) : {};
  };

  return {
    values: () => ({ ...values }),
    errors: () => ({ ...errors }),
    touched: () => ({ ...touched }),

    set(name, value) {
      values = { ...values, [name]: value };
      revalidate();
      notify();
    },

    touch(name) {
      touched = { ...touched, [name]: true };
      notify();
    },

    async submit() {
      // Touching everything on submit is deliberate: a user who pressed the
      // button has a right to see every problem at once.
      for (const key of Object.keys(values)) touched[key as keyof V] = true;
      revalidate();
      notify();
      if (hasErrors(errors) || submitting) return false;
      submitting = true;
      try {
        await options.onSubmit?.(this.values());
        return true;
      } finally {
        submitting = false;
      }
    },

    reset() {
      values = { ...options.initial };
      touched = {};
      revalidate();
      notify();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    destroy() {
      listeners.clear();
    },
  };
}

/** True for a value that behaves like a form handle (duck-typed across realms). */
export function isFormHandle(value: unknown): value is FormHandle<Record<string, unknown>> {
  return Boolean(
    value
    && typeof value === "object"
    && typeof (value as FormHandle<Record<string, unknown>>).set === "function"
    && typeof (value as FormHandle<Record<string, unknown>>).values === "function"
    && typeof (value as FormHandle<Record<string, unknown>>).subscribe === "function",
  );
}
