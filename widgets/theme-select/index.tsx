"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const THEME_KEY = "theme";

const themeItems = {
  system: "Системная",
  light: "Светлая",
  dark: "Тёмная",
} as const;

type ThemeChoice = keyof typeof themeItems;

function readTheme(): ThemeChoice {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return "system";
}

function prefersDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice !== "light" && prefersDark());
  document.documentElement.classList.toggle("dark", dark);
}

function writeTheme(choice: ThemeChoice) {
  if (choice === "system") localStorage.removeItem(THEME_KEY);
  else localStorage.setItem(THEME_KEY, choice);
  applyTheme(choice);
}

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);

  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== localStorage) return;
    if (event.key !== THEME_KEY && event.key !== null) return;
    applyTheme(readTheme());
    onStoreChange();
  };
  window.addEventListener("storage", onStorage);

  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMedia = () => {
    if (readTheme() !== "system") return;
    applyTheme("system");
    onStoreChange();
  };
  media.addEventListener("change", onMedia);

  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", onMedia);
  };
}

function getSnapshot(): ThemeChoice | null {
  return readTheme();
}

function getServerSnapshot(): ThemeChoice | null {
  return null;
}

export default function ThemeSelect() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = theme !== null;

  // The inline script in the root layout paints the theme before hydration.
  // A storage event from another tab can land after that script and before
  // this component subscribes, so the event is missed. Applying the snapshot
  // here covers that gap and any later store update.
  useLayoutEffect(() => {
    if (theme !== null) applyTheme(theme);
  }, [theme]);

  return (
    <Select
      items={themeItems}
      value={hydrated ? theme : null}
      disabled={!hydrated}
      onValueChange={(value) => {
        if (value !== "system" && value !== "light" && value !== "dark") return;
        writeTheme(value);
        emit();
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label="Цветовая тема"
        data-testid="theme-select"
        className="w-36 disabled:opacity-100"
      >
        <SelectValue placeholder="">{(value) => (value ? themeItems[value as ThemeChoice] : "")}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="system" data-testid="theme-system">Системная</SelectItem>
        <SelectItem value="light" data-testid="theme-light">Светлая</SelectItem>
        <SelectItem value="dark" data-testid="theme-dark">Тёмная</SelectItem>
      </SelectContent>
    </Select>
  );
}
