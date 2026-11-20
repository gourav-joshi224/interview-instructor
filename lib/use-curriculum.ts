"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Curriculum } from "@/lib/types";

let cached: Curriculum | null = null;

/** Topics, subtopics and levels come from the backend so the UI never drifts from what it can generate. */
export function useCurriculum() {
  const [curriculum, setCurriculum] = useState<Curriculum | null>(cached);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cached) return;
    let active = true;
    apiFetch<Curriculum>("/curriculum")
      .then((data) => {
        cached = data;
        if (active) {
          setCurriculum(data);
          setError("");
        }
      })
      .catch((requestError: Error) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return { curriculum, error, retry: () => setAttempt((value) => value + 1) };
}
