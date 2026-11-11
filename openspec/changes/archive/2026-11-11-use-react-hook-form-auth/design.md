# Design

## Context

See proposal.md for why. Today `app/login/page.tsx` and `app/register/page.tsx` are client forms. Each uses `useActionState` against `login` or `register` in `app/actions/auth.ts` (`(_prevState, formData) => AuthFormState`) and a hand-written `onSubmit` that `safeParse`s `loginFormSchema` / `registerFormSchema` from `lib/validation/auth.ts` only when the visitor clicks submit. `required` on the inputs lets the browser show its own empty-field tooltip before that handler runs.

`react-hook-form` is already a dependency and is used in `app/components/board-sidebar/owned-board-row.tsx` without a schema resolver. Zod is 4.x. `@hookform/resolvers` is not part of the intended design surface yet; `zodResolver` from `@hookform/resolvers/zod` accepts Zod 4.

The server actions stay the security boundary (see `d-user-auth-6`). Their anchors are `login` and `register`.

## Goals / Non-Goals

**Goals:**

- Drive both auth forms from `useForm` so the specs in `specs/user-auth/spec.md` hold: the edited field validates on change, the whole schema validates on submit, and a failing schema does not call the server action.
- Keep the existing zod schemas as the only client rule set, including the `confirmPassword` refine.
- Keep `useActionState` as the source of `pending` and of the single server `error` string.

**Non-Goals:**

- Changing field set, copy, layout, or the password-policy rules.
- Rewriting the board sidebar's `useForm` usage.
- Introducing the shadcn Form component.

## Decisions

### 1. `useForm({ mode: "onChange", resolver: zodResolver(schema) })`

`mode: "onChange"` validates the field the visitor is editing. `handleSubmit` still runs the whole schema before its callback, which is the submit gate. `zodResolver` maps schema issues, including the refine on `confirmPassword`, into `formState.errors`.

Alternatives considered: copying the rules into `register({ required, minLength, pattern })` (drifts from `lib/validation/auth.ts`), or a hand-rolled resolver around `safeParse` (reimplements refine-path mapping that `zodResolver` already does).

On registration, the mismatch message lives on `confirmPassword`. Changing `password` after `confirmPassword` already has a value must call `trigger("confirmPassword")` from the password field's `onChange`. Otherwise that message stays stale, because a change-event only publishes the error for the field that changed. Submit still checks the pair.

### 2. Keep `useActionState`; dispatch `FormData` from `handleSubmit`

`handleSubmit` always calls `preventDefault`, so the form's `action` does not run when JavaScript is on. The callback builds `FormData` from the parsed values (username is already trimmed by the schema; the server trims again) and calls `formAction` inside `startTransition`. Leave `action={formAction}` on the `<form>` so a request with JavaScript disabled still reaches the server action, which re-validates.

The submit button stays disabled from `useActionState`'s `pending`, not from `isSubmitting`. The imperative dispatch does not return a promise, so `isSubmitting` drops immediately.

Alternative considered: drop `useActionState` and call `login(undefined, formData)` the way the sidebar calls `shareBoard`. That reimplements pending and error state and steps away from the action signature these pages already use. The action signatures stay `(prevState, formData)`.

Server failures stay one string, `state.error`, above the button. Do not map them onto fields. The login failure stays the same generic message for an unknown username and a wrong password.

### 3. `noValidate`, and drop the `required` attributes

Otherwise the browser tooltip wins on an empty field and the Russian schema message never shows. Keep `autoComplete`, the password hint, and `maxLength={20}` on the registration username.

### 4. Delete the unused error types

`LoginFormErrors` and `RegisterFormErrors` in `lib/validation/auth.ts` exist only for the manual `useState`. Remove them once nothing imports them. Do not change the schemas.

### 5. Anchors are not touched

No anchor is added or updated. `login` and `register` keep their current CONTRACT text: untrusted `FormData`, authoritative checks inside the action, `confirmPassword` checked and never persisted, login errors not split by cause. Client form wiring is not an anchored block. Do not add structured logs here, and do not log passwords, hashes, or tokens.

This change adds no table, route, server action, or external integration. It does record one decision in `docs/architecture/project-graph.xml` in the same change: client auth forms use react-hook-form plus the existing zod schemas, with `onChange` for the edited field and a full-schema check before the server action; the server action remains the check that can be trusted. Next free id in that file is `d-user-auth-9`.

## Risks / Trade-offs

- [Change-mode validation runs the whole schema, then the form library publishes only the edited field's error] → Confirm in the browser that an untouched neighbor stays quiet, and that `trigger("confirmPassword")` is what keeps the mismatch line current.
- [`handleSubmit` swallows the native submit, so a bug in the manual `formAction` dispatch would never reach the server] → Call `formAction` only after the schema succeeds, and keep the `action` attribute for the no-JavaScript path.
- [A later edit to `lib/password-policy.ts` can drift from the zod mirror] → Unchanged from `d-user-auth-6`. This change does not add a second client rule set.

## Migration Plan

No data migration. Ship the two pages and the `@hookform/resolvers` dependency together. Rollback is reverting those pages and the dependency; sessions, hashes, and the server actions are untouched.

## Open Questions

None.
