"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  IconBuildingSkyscraper,
  IconUpload,
  IconTrash,
  IconLoader2,
  IconCheck,
  IconFileText,
  IconPhoto,
} from "@tabler/icons-react";
import {
  updateOrganization,
  uploadOrganizationAssetAction,
  removeOrganizationAssetAction,
} from "./actions";
import { DocumentHeader } from "@/components/shared/document-header";

export interface OrganizationFormValues {
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  primaryColor: string | null;
  status: string;
  website: string | null;
  gstin: string | null;
  pan: string | null;
  registeredAddress: string | null;
  logoUrl: string | null;
  letterheadUrl: string | null;
  documentHeaderPreference: "logo" | "letterhead";
}

export interface OrganizationFeatures {
  site_updates: boolean;
  documents: boolean;
  client_decisions: boolean;
  change_orders: boolean;
  payments: boolean;
}

interface SettingsFormProps {
  organization: OrganizationFormValues;
  features: OrganizationFeatures | null;
}

const FEATURE_LABELS: { key: keyof OrganizationFeatures; label: string }[] = [
  { key: "site_updates", label: "Site updates" },
  { key: "documents", label: "Documents" },
  { key: "client_decisions", label: "Client decisions" },
  { key: "change_orders", label: "Change orders" },
  { key: "payments", label: "Payments" },
];

export function SettingsForm({ organization, features }: SettingsFormProps) {
  const router = useRouter();

  // Basic Details
  const [name, setName] = useState(organization.name);
  const [contactEmail, setContactEmail] = useState(organization.contactEmail ?? "");
  const [contactPhone, setContactPhone] = useState(organization.contactPhone ?? "");
  const [primaryColor, setPrimaryColor] = useState(organization.primaryColor ?? "");
  const [website, setWebsite] = useState(organization.website ?? "");
  const [gstin, setGstin] = useState(organization.gstin ?? "");
  const [pan, setPan] = useState(organization.pan ?? "");
  const [registeredAddress, setRegisteredAddress] = useState(organization.registeredAddress ?? "");

  // Document Header Preference
  const [documentHeaderPreference, setDocumentHeaderPreference] = useState<"logo" | "letterhead">(
    organization.documentHeaderPreference || "logo",
  );

  // Asset URLs (signed previews)
  const [logoUrl, setLogoUrl] = useState<string | null>(organization.logoUrl);
  const [letterheadUrl, setLetterheadUrl] = useState<string | null>(organization.letterheadUrl);

  // Upload States
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLetterhead, setUploadingLetterhead] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);

  // Form Submission States
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // File Input Refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const letterheadInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    const result = await updateOrganization({
      name,
      contactEmail,
      contactPhone,
      primaryColor,
      website,
      gstin,
      pan,
      registeredAddress,
      documentHeaderPreference,
    });

    setSaving(false);
    if (!result.success) {
      setError(result.error ?? "Unable to save organization settings");
      return;
    }

    setSaved(true);
    router.refresh();
  }

  async function handleFileUpload(file: File, assetType: "logo" | "letterhead") {
    setAssetError(null);
    if (assetType === "logo") setUploadingLogo(true);
    else setUploadingLetterhead(true);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("assetType", assetType);

      const res = await uploadOrganizationAssetAction(fd);
      if (!res.success) {
        setAssetError(res.error || `Failed to upload ${assetType}`);
      } else if (res.url) {
        if (assetType === "logo") {
          setLogoUrl(res.url);
        } else {
          setLetterheadUrl(res.url);
        }
        router.refresh();
      }
    } catch (err: unknown) {
      setAssetError(err instanceof Error ? err.message : `Failed to upload ${assetType}`);
    } finally {
      if (assetType === "logo") setUploadingLogo(false);
      else setUploadingLetterhead(false);
    }
  }

  async function handleRemoveAsset(assetType: "logo" | "letterhead") {
    setAssetError(null);
    if (assetType === "logo") setUploadingLogo(true);
    else setUploadingLetterhead(true);

    try {
      const res = await removeOrganizationAssetAction(assetType);
      if (!res.success) {
        setAssetError(res.error || `Failed to remove ${assetType}`);
      } else {
        if (assetType === "logo") {
          setLogoUrl(null);
        } else {
          setLetterheadUrl(null);
        }
        router.refresh();
      }
    } catch (err: unknown) {
      setAssetError(err instanceof Error ? err.message : `Failed to remove ${assetType}`);
    } finally {
      if (assetType === "logo") setUploadingLogo(false);
      else setUploadingLetterhead(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* =========================================================
            SECTION 1: BASIC & LEGAL INFORMATION
        ========================================================= */}
        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold">Basic Information</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Official company details used across ERP modules, communications, and legal documents.
          </p>

          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Organization name <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Acme Constructions Pvt Ltd"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Company Website <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
              </label>
              <Input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://www.company.com"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Contact email</label>
                <Input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="admin@company.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Contact phone</label>
                <Input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  GSTIN <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                </label>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  maxLength={15}
                  className="font-mono uppercase"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">15-character Goods & Services Tax ID</p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  PAN <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                </label>
                <Input
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  className="font-mono uppercase"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">10-character Permanent Account Number</p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Registered Address <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
              </label>
              <textarea
                value={registeredAddress}
                onChange={(e) => setRegisteredAddress(e.target.value)}
                placeholder="Official corporate or registered office address..."
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Printed on formal purchase orders, invoices, and letterheads.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Brand color</label>
              <div className="flex items-center gap-2">
                <Input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#000000"}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-8 w-14 px-1"
                />
                <Input
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#2563eb"
                  className="max-w-[180px] font-mono"
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Accent color used in branded views. Leave blank to clear.
              </p>
            </div>
          </div>
        </div>

        {/* =========================================================
            SECTION 2: COMPANY BRANDING & ASSETS (LOGO & LETTERHEAD)
        ========================================================= */}
        <div className="rounded-lg border bg-card p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Branding & Document Assets</h2>
            <p className="text-sm text-muted-foreground">
              Upload your official company logo and company letterhead used across ERP documents.
            </p>
          </div>

          {assetError && (
            <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
              {assetError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* A. COMPANY LOGO */}
            <div className="rounded-lg border border-border/80 bg-muted/10 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <IconPhoto className="h-4 w-4 text-primary" /> Company Logo
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Square or transparent logo for document headers and badges.
                  </p>
                </div>
                {logoUrl && (
                  <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500/30">
                    Uploaded
                  </Badge>
                )}
              </div>

              {/* Logo Preview */}
              <div className="flex items-center justify-center rounded-md border border-dashed bg-background p-4 min-h-[120px]">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Company Logo Preview"
                    className="max-h-24 max-w-full object-contain"
                  />
                ) : (
                  <div className="text-center text-muted-foreground space-y-1">
                    <IconBuildingSkyscraper className="h-8 w-8 mx-auto opacity-40" />
                    <p className="text-xs">No logo uploaded</p>
                  </div>
                )}
              </div>

              {/* Upload & Remove Controls */}
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={logoInputRef}
                  accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, "logo");
                  }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingLogo}
                  onClick={() => logoInputRef.current?.click()}
                  className="gap-1.5 text-xs"
                >
                  {uploadingLogo ? (
                    <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <IconUpload className="h-3.5 w-3.5" />
                  )}
                  {logoUrl ? "Replace Logo" : "Upload Logo"}
                </Button>

                {logoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={uploadingLogo}
                    onClick={() => handleRemoveAsset("logo")}
                    className="gap-1.5 text-xs text-destructive hover:text-destructive"
                  >
                    <IconTrash className="h-3.5 w-3.5" /> Remove
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">PNG, JPG, WebP, SVG up to 5MB.</p>
            </div>

            {/* B. COMPANY LETTERHEAD */}
            <div className="rounded-lg border border-border/80 bg-muted/10 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <IconFileText className="h-4 w-4 text-primary" /> Company Letterhead
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Full-width official header banner for ERP documents.
                  </p>
                </div>
                {letterheadUrl && (
                  <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500/30">
                    Uploaded
                  </Badge>
                )}
              </div>

              {/* Letterhead Preview */}
              <div className="flex items-center justify-center rounded-md border border-dashed bg-background p-4 min-h-[120px]">
                {letterheadUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={letterheadUrl}
                    alt="Company Letterhead Preview"
                    className="max-h-24 max-w-full object-contain"
                  />
                ) : (
                  <div className="text-center text-muted-foreground space-y-1">
                    <IconFileText className="h-8 w-8 mx-auto opacity-40" />
                    <p className="text-xs">No letterhead uploaded</p>
                  </div>
                )}
              </div>

              {/* Upload & Remove Controls */}
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={letterheadInputRef}
                  accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, "letterhead");
                  }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingLetterhead}
                  onClick={() => letterheadInputRef.current?.click()}
                  className="gap-1.5 text-xs"
                >
                  {uploadingLetterhead ? (
                    <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <IconUpload className="h-3.5 w-3.5" />
                  )}
                  {letterheadUrl ? "Replace Letterhead" : "Upload Letterhead"}
                </Button>

                {letterheadUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={uploadingLetterhead}
                    onClick={() => handleRemoveAsset("letterhead")}
                    className="gap-1.5 text-xs text-destructive hover:text-destructive"
                  >
                    <IconTrash className="h-3.5 w-3.5" /> Remove
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                High-resolution banner (PNG, JPG, WebP up to 5MB).
              </p>
            </div>
          </div>
        </div>

        {/* =========================================================
            SECTION 3: DOCUMENT HEADER PREFERENCE
        ========================================================= */}
        <div className="rounded-lg border bg-card p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Document Header</h2>
            <p className="text-sm text-muted-foreground">
              Select how your company identity is presented at the top of all generated ERP documents.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Option A: Logo & Company Name */}
            <label
              className={`relative flex cursor-pointer flex-col rounded-lg border p-4 transition-all ${
                documentHeaderPreference === "logo"
                  ? "border-primary bg-primary/5 shadow-xs dark:border-primary"
                  : "border-border hover:bg-muted/30"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="documentHeaderPreference"
                    value="logo"
                    checked={documentHeaderPreference === "logo"}
                    onChange={() => setDocumentHeaderPreference("logo")}
                    className="h-4 w-4 text-primary focus:ring-primary"
                  />
                  <span className="font-semibold text-sm">Logo & Company Name</span>
                </div>
                {documentHeaderPreference === "logo" && (
                  <Badge variant="default" className="text-[10px] gap-1 px-1.5 py-0">
                    <IconCheck className="h-3 w-3" /> Selected
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Uses the company logo alongside company name, registered address, tax credentials (GSTIN/PAN),
                and contact information in a standardized header layout.
              </p>
            </label>

            {/* Option B: Company Letterhead */}
            <label
              className={`relative flex cursor-pointer flex-col rounded-lg border p-4 transition-all ${
                documentHeaderPreference === "letterhead"
                  ? "border-primary bg-primary/5 shadow-xs dark:border-primary"
                  : "border-border hover:bg-muted/30"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="documentHeaderPreference"
                    value="letterhead"
                    checked={documentHeaderPreference === "letterhead"}
                    onChange={() => setDocumentHeaderPreference("letterhead")}
                    className="h-4 w-4 text-primary focus:ring-primary"
                  />
                  <span className="font-semibold text-sm">Company Letterhead</span>
                </div>
                {documentHeaderPreference === "letterhead" && (
                  <Badge variant="default" className="text-[10px] gap-1 px-1.5 py-0">
                    <IconCheck className="h-3 w-3" /> Selected
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                Places your uploaded full-width company letterhead banner across the top of all generated documents,
                above the document content.
              </p>
            </label>
          </div>

          {/* Live Interactive Header Preview */}
          <div className="mt-4 pt-4 border-t space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Document Header Preview
              </span>
              <span className="text-[11px] text-muted-foreground">
                Simulated view of ERP document header
              </span>
            </div>
            <div className="rounded-md border bg-white p-6 dark:bg-zinc-950 shadow-xs">
              <DocumentHeader
                organization={{
                  name: name || "Your Company Name",
                  website: website || null,
                  gstin: gstin || null,
                  pan: pan || null,
                  registeredAddress: registeredAddress || null,
                  contactEmail: contactEmail || null,
                  contactPhone: contactPhone || null,
                  logoUrl,
                  letterheadUrl,
                  documentHeaderPreference,
                }}
                documentTitle="PURCHASE ORDER"
                documentNumber="PO-2026-001"
                documentDate={new Date().toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              />
              <div className="py-8 text-center text-xs text-muted-foreground border-2 border-dashed rounded-md bg-muted/10">
                [ Document Content Body (e.g. Items, Quantities, Pricing, Terms) ]
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================
            SECTION 4: STATUS & FEATURES (PRESERVED)
        ========================================================= */}
        <div className="rounded-lg border bg-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Organization Status</h2>
              <p className="text-sm text-muted-foreground">
                Managed by Super Admin. Owners cannot change this.
              </p>
            </div>
            <Badge variant="secondary">
              {organization.status === "active" ? "Active" : "Suspended"}
            </Badge>
          </div>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold">Feature Configuration</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Managed by Super Admin. Showing current state only.
          </p>
          <div className="flex flex-wrap gap-2">
            {FEATURE_LABELS.map(({ key, label }) => {
              const enabled = features?.[key] ?? false;
              return (
                <Badge
                  key={key}
                  variant={enabled ? "default" : "outline"}
                  className="px-3 py-1 text-sm"
                >
                  {label}: {enabled ? "On" : "Off"}
                </Badge>
              );
            })}
            {!features && (
              <p className="text-sm text-muted-foreground">No feature configuration found.</p>
            )}
          </div>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        {saved && (
          <p className="text-sm text-emerald-600 dark:text-emerald-400">
            Organization settings saved successfully.
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}