# Tasks

## 1. Resolver dependency

- [x] 1.1 Add `@hookform/resolvers` and verify `package.json` lists it and that `zodResolver` can be imported from `@hookform/resolvers/zod`. Do not add a second copy of the password rules.

## 2. Login form

- [x] 2.1 Rebuild `app/login/page.tsx` on `useForm` with `mode: "onChange"` and `zodResolver(loginFormSchema)`, keeping `useActionState(login)`. Set `noValidate`, drop `required`, keep `autoComplete` and the current classes and Russian copy. On a successful schema check, build `FormData` from the parsed values and dispatch `formAction` inside `startTransition`. Leave `action={formAction}` on the form. Disable the button with `pending`, and keep showing `state.error` as one string above the button. Verify by reading the page: those pieces are present, and the manual `useState` error object is gone.

## 3. Registration form

- [x] 3.1 Rebuild `app/register/page.tsx` the same way with `registerFormSchema`. Keep the password hint and `maxLength={20}` on the username. When `password` changes and `confirmPassword` already has a value, call `trigger("confirmPassword")`. Verify by reading the page for `mode: "onChange"`, `zodResolver(registerFormSchema)`, `noValidate`, the `trigger("confirmPassword")` call, `startTransition` around `formAction`, and `state.error` still rendered as one string.

## 4. Unused types

- [x] 4.1 Remove `LoginFormErrors` and `RegisterFormErrors` from `lib/validation/auth.ts`. Leave the schemas unchanged. Verify with a search that nothing still imports those types.

## 5. Anchors

- [x] 5.1 Do not add or edit a semantic anchor or CONTRACT. Client form wiring is not auth hashing, the `login`/`register` actions, board access, task priority, board sharing, or delete-user handling. Verify `app/actions/auth.ts` is unchanged and that `app/login/page.tsx` and `app/register/page.tsx` contain no `[ANCHOR:` block.

## 6. Architecture graph

- [x] 6.1 Update `docs/architecture/project-graph.xml` in this same change with decision `d-user-auth-9`, dated 2026-11-11: client auth forms use react-hook-form plus the existing zod schemas, validating the edited field on change and the whole schema before the server action, while the server action remains the check that can be trusted. No new component or connection. Verify the decision id and that summary are in the file.

## 7. Integration

- [x] 7.1 In the browser, exercise `specs/user-auth/spec.md` on `/login` and `/register`. Typing in one field shows only that field's Russian error, and fixing it clears the error. Submitting an empty form shows every required field at once, with no browser required-tooltip in place of those messages, and does not reach the server. A short password, a password without an uppercase letter or a digit, and a mismatched confirmation do not create an account. After the confirmation is filled, editing the password updates «Пароли не совпадают» without another submit. Invalid login shows one generic Russian error and does not sign in. A valid login and a valid registration reach the server and land on the home page. A taken username still comes back as the server error string. Verify each of these holds.
