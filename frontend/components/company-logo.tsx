"use client";

import { useState } from "react";

const companyIcons = new Set([
  "accenture", "anthropic", "capgemini", "cognizant", "databricks",
  "de_shaw", "deloitte", "epam", "ey", "hcltech", "infosys", "intel",
  "jpmc", "openai", "sony", "spacex", "tcs", "wells_fargo", "wipro",
]);

interface CompanyLogoProps {
  id: string;
  name: string;
  size?: number;
}

export function CompanyLogo({ id, name, size = 44 }: CompanyLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const extension = companyIcons.has(id) ? "png" : "svg";
  const logoSrc = `/logos/${encodeURIComponent(id)}.${extension}`;

  const initials = name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  return (
    <div
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-xl border border-line bg-white p-1.5 shadow-xs transition-transform duration-200 group-hover:scale-105 dark:border-line-dark"
    >
      {failedSrc !== logoSrc ? (
        <img
          key={logoSrc}
          src={logoSrc}
          alt=""
          className="h-full w-full object-contain"
          onError={() => setFailedSrc(logoSrc)}
        />
      ) : (
        <span className="text-xs font-bold text-slate-700">{initials}</span>
      )}
    </div>
  );
}
