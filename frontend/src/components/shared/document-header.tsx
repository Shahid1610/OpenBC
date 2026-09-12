"use client";

import React from "react";
import { IconBuildingSkyscraper, IconInfoCircle } from "@tabler/icons-react";

export type DocumentHeaderPreference = "logo" | "letterhead";

export interface OrganizationDocumentHeaderInfo {
  name: string;
  website?: string | null;
  gstin?: string | null;
  pan?: string | null;
  registeredAddress?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
  letterheadUrl?: string | null;
  documentHeaderPreference?: DocumentHeaderPreference | string | null;
}

export interface DocumentHeaderProps {
  organization: OrganizationDocumentHeaderInfo;
  documentTitle?: string;
  documentSubtitle?: string;
  documentNumber?: string;
  documentDate?: string;
  className?: string;
  hideDocumentDetails?: boolean;
}

/**
 * Universal ERP Document Header
 *
 * Respects global organization-level preference:
 * - "Logo & Company Name" (default)
 * - "Company Letterhead"
 *
 * Handles missing logo / letterhead gracefully with clean fallbacks.
 */
export function DocumentHeader({
  organization,
  documentTitle,
  documentSubtitle,
  documentNumber,
  documentDate,
  className = "",
  hideDocumentDetails = false,
}: DocumentHeaderProps) {
  const preference: DocumentHeaderPreference =
    organization.documentHeaderPreference === "letterhead" ? "letterhead" : "logo";

  const hasLetterhead = Boolean(organization.letterheadUrl?.trim());
  const hasLogo = Boolean(organization.logoUrl?.trim());

  // --------------------------------------------------------------------------
  // CASE 1: Company Letterhead Preference
  // --------------------------------------------------------------------------
  if (preference === "letterhead") {
    if (hasLetterhead) {
      return (
        <header className={`w-full border-b border-zinc-200 pb-4 mb-6 dark:border-zinc-800 print:border-zinc-800 ${className}`}>
          {/* Full-width Company Letterhead */}
          <div className="w-full flex justify-center items-center overflow-hidden mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={organization.letterheadUrl!}
              alt={`${organization.name} Letterhead`}
              className="w-full max-h-48 object-contain object-center rounded-sm"
            />
          </div>

          {/* Optional Document Details Bar beneath Letterhead */}
          {!hideDocumentDetails && (documentTitle || documentNumber) && (
            <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-dashed border-zinc-200 dark:border-zinc-800 print:border-zinc-400">
              <div>
                {documentTitle && (
                  <h1 className="text-xl font-bold tracking-tight text-foreground uppercase print:text-black">
                    {documentTitle}
                  </h1>
                )}
                {documentSubtitle && (
                  <p className="text-xs text-muted-foreground print:text-zinc-600 mt-0.5">
                    {documentSubtitle}
                  </p>
                )}
              </div>
              <div className="text-right text-xs">
                {documentNumber && (
                  <p className="font-semibold text-foreground print:text-black">
                    <span className="text-muted-foreground font-normal">Doc #: </span>
                    {documentNumber}
                  </p>
                )}
                {documentDate && (
                  <p className="text-muted-foreground print:text-zinc-600 mt-0.5">
                    <span>Date: </span>
                    {documentDate}
                  </p>
                )}
              </div>
            </div>
          )}
        </header>
      );
    }

    // Fallback: Letterhead preference selected, but no letterhead file uploaded
    // Render standard logo/company header with a graceful notice so document is complete
    return (
      <header className={`w-full border-b border-zinc-200 pb-4 mb-6 dark:border-zinc-800 print:border-zinc-800 ${className}`}>
        {/* Subtle notice for fallback in interactive preview */}
        <div className="hidden print:hidden mb-2 rounded bg-amber-50 px-2.5 py-1 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <span className="flex items-center gap-1">
            <IconInfoCircle className="h-3.5 w-3.5 inline shrink-0" />
            Letterhead preferred but not uploaded. Displaying company details fallback.
          </span>
        </div>

        <LogoHeaderLayout
          organization={organization}
          hasLogo={hasLogo}
          documentTitle={documentTitle}
          documentSubtitle={documentSubtitle}
          documentNumber={documentNumber}
          documentDate={documentDate}
          hideDocumentDetails={hideDocumentDetails}
        />
      </header>
    );
  }

  // --------------------------------------------------------------------------
  // CASE 2: Logo & Company Name Preference (Default)
  // --------------------------------------------------------------------------
  return (
    <header className={`w-full border-b border-zinc-200 pb-4 mb-6 dark:border-zinc-800 print:border-zinc-800 ${className}`}>
      <LogoHeaderLayout
        organization={organization}
        hasLogo={hasLogo}
        documentTitle={documentTitle}
        documentSubtitle={documentSubtitle}
        documentNumber={documentNumber}
        documentDate={documentDate}
        hideDocumentDetails={hideDocumentDetails}
      />
    </header>
  );
}

interface LogoHeaderLayoutProps {
  organization: OrganizationDocumentHeaderInfo;
  hasLogo: boolean;
  documentTitle?: string;
  documentSubtitle?: string;
  documentNumber?: string;
  documentDate?: string;
  hideDocumentDetails?: boolean;
}

function LogoHeaderLayout({
  organization,
  hasLogo,
  documentTitle,
  documentSubtitle,
  documentNumber,
  documentDate,
  hideDocumentDetails,
}: LogoHeaderLayoutProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      {/* Left Column: Logo & Company Details */}
      <div className="flex items-start gap-4">
        {hasLogo ? (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/20 p-1 dark:border-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={organization.logoUrl!}
              alt={`${organization.name} Logo`}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-muted-foreground dark:border-zinc-800">
            <IconBuildingSkyscraper className="h-7 w-7" />
          </div>
        )}

        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-foreground print:text-black">
            {organization.name}
          </h2>
          {organization.registeredAddress && (
            <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed print:text-zinc-600 max-w-sm">
              {organization.registeredAddress}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground print:text-zinc-600">
            {organization.contactPhone && (
              <span>Tel: {organization.contactPhone}</span>
            )}
            {organization.contactEmail && (
              <span>Email: {organization.contactEmail}</span>
            )}
            {organization.website && (
              <span>Web: {organization.website}</span>
            )}
          </div>
          {(organization.gstin || organization.pan) && (
            <div className="flex flex-wrap items-center gap-x-3 text-[11px] font-medium text-foreground/80 print:text-black pt-0.5">
              {organization.gstin && (
                <span>GSTIN: <strong className="font-mono">{organization.gstin}</strong></span>
              )}
              {organization.pan && (
                <span>PAN: <strong className="font-mono">{organization.pan}</strong></span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Document Details */}
      {!hideDocumentDetails && (documentTitle || documentNumber || documentDate) && (
        <div className="sm:text-right text-left shrink-0">
          {documentTitle && (
            <h1 className="text-xl font-extrabold uppercase tracking-tight text-foreground print:text-black">
              {documentTitle}
            </h1>
          )}
          {documentSubtitle && (
            <p className="text-xs text-muted-foreground print:text-zinc-600">
              {documentSubtitle}
            </p>
          )}
          <div className="mt-2 space-y-0.5 text-xs">
            {documentNumber && (
              <p className="font-semibold text-foreground print:text-black">
                <span className="text-muted-foreground font-normal">Number: </span>
                {documentNumber}
              </p>
            )}
            {documentDate && (
              <p className="text-muted-foreground print:text-zinc-600">
                <span>Date: </span>
                {documentDate}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
