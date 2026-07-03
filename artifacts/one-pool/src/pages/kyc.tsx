import { useState, useRef } from "react";
import { useGetKycStatus, useSubmitKyc } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, ShieldOff, Clock, AlertCircle, CheckCircle2, Upload, X, FileImage, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

// ─── Document upload helper ─────────────────────────────────────────────────

async function uploadDocument(file: File): Promise<string> {
  const res = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
  });
  if (!res.ok) throw new Error("Failed to get upload URL");
  const { uploadURL, objectPath } = await res.json();

  const upload = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!upload.ok) throw new Error("Failed to upload document");
  return objectPath;
}

// ─── File Upload Card ───────────────────────────────────────────────────────

interface DocUploadProps {
  label: string;
  hint: string;
  value: string | null;
  onChange: (path: string | null) => void;
}

function DocUpload({ label, hint, value, onChange }: DocUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      toast({ title: "Invalid file type", description: "Please upload an image (JPG, PNG) or PDF.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Maximum file size is 5 MB.", variant: "destructive" });
      return;
    }

    if (file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    }

    setUploading(true);
    try {
      const path = await uploadDocument(file);
      onChange(path);
    } catch {
      toast({ title: "Upload failed", description: "Could not upload document. Please try again.", variant: "destructive" });
      setPreviewUrl(null);
      onChange(null);
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    onChange(null);
    setPreviewUrl(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div>
      <label className="text-sm font-medium mb-1.5 block">{label}</label>
      <p className="text-xs text-muted-foreground mb-2">{hint}</p>

      {value ? (
        <div className="relative border rounded-xl overflow-hidden bg-muted/30">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="w-full max-h-40 object-contain p-2" />
          ) : (
            <div className="flex items-center gap-3 p-3">
              <FileImage className="h-8 w-8 text-primary shrink-0" />
              <span className="text-sm text-muted-foreground truncate">Document uploaded</span>
            </div>
          )}
          <div className="absolute inset-0 bg-green-500/10 flex items-center justify-end pr-3 pt-2 pointer-events-none">
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
          <button
            onClick={handleClear}
            className="absolute top-2 left-2 bg-background rounded-full p-0.5 shadow border text-muted-foreground hover:text-destructive transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div
          className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) handleFile(file);
          }}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-7 w-7 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Uploading…</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-7 w-7 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-primary">Click to upload</span> or drag & drop
              </p>
              <p className="text-xs text-muted-foreground">JPG, PNG or PDF • Max 5 MB</p>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
        </div>
      )}
    </div>
  );
}

// ─── Status Banner ──────────────────────────────────────────────────────────

function StatusBanner({ status, rejectionReason }: { status: string; rejectionReason?: string | null }) {
  if (status === "verified") return (
    <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-xl mb-6">
      <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
      <div>
        <p className="font-semibold text-green-700">KYC Verified</p>
        <p className="text-sm text-green-600">Your identity has been verified. You can withdraw winnings without limit.</p>
      </div>
    </div>
  );
  if (status === "pending") return (
    <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-6">
      <Clock className="h-6 w-6 text-amber-600 shrink-0" />
      <div>
        <p className="font-semibold text-amber-700">Under Review</p>
        <p className="text-sm text-amber-600">Your KYC is being reviewed. This usually takes 1–2 business days.</p>
      </div>
    </div>
  );
  if (status === "rejected") return (
    <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl mb-6">
      <ShieldOff className="h-6 w-6 text-red-600 shrink-0" />
      <div>
        <p className="font-semibold text-red-700">KYC Rejected — Please Resubmit</p>
        {rejectionReason && <p className="text-sm text-red-600">Reason: {rejectionReason}</p>}
      </div>
    </div>
  );
  return null;
}

// ─── Main KYC Page ──────────────────────────────────────────────────────────

export default function KycPage() {
  const { data: kycStatus, refetch } = useGetKycStatus();
  const submitKyc = useSubmitKyc();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarFrontUrl, setAadhaarFrontUrl] = useState<string | null>(null);
  const [aadhaarBackUrl, setAadhaarBackUrl] = useState<string | null>(null);
  const [panUrl, setPanUrl] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!fullName.trim()) { toast({ title: "Full name is required", variant: "destructive" }); return; }
    if (!panNumber.trim()) { toast({ title: "PAN number is required", variant: "destructive" }); return; }
    if (!aadhaarNumber.trim()) { toast({ title: "Aadhaar number is required", variant: "destructive" }); return; }
    if (!aadhaarFrontUrl) { toast({ title: "Aadhaar front photo is required", variant: "destructive" }); return; }
    if (!aadhaarBackUrl) { toast({ title: "Aadhaar back photo is required", variant: "destructive" }); return; }
    if (!panUrl) { toast({ title: "PAN card photo is required", variant: "destructive" }); return; }

    submitKyc.mutate(
      { data: { fullName, panNumber: panNumber.toUpperCase(), aadhaarNumber, aadhaarFrontUrl, aadhaarBackUrl, panUrl } as any },
      {
        onSuccess: () => {
          setSubmitted(true);
          refetch();
          queryClient.invalidateQueries();
          toast({ title: "KYC submitted!", description: "We'll review your documents within 1–2 business days." });
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error ?? "Submission failed. Please try again.";
          toast({ title: "Submission failed", description: msg, variant: "destructive" });
        },
      }
    );
  };

  const isVerified = kycStatus?.status === "verified";
  const canSubmit = !kycStatus || kycStatus.status === "rejected";

  const allDocsUploaded = !!aadhaarFrontUrl && !!aadhaarBackUrl && !!panUrl;
  const progress = [!!fullName, !!panNumber, aadhaarNumber.replace(/\D/g, "").length === 12, !!aadhaarFrontUrl, !!aadhaarBackUrl, !!panUrl].filter(Boolean).length;

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-primary" /> KYC Verification
        </h1>
        <p className="text-muted-foreground mt-1">Verify your identity to unlock withdrawals. Upload your Aadhaar and PAN card documents.</p>
      </div>

      {kycStatus && <StatusBanner status={kycStatus.status} rejectionReason={kycStatus.rejectionReason} />}

      {/* Why KYC */}
      <Card className="mb-6 border-primary/20 bg-primary/5">
        <CardContent className="pt-4 pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center text-sm">
            <div>
              <CheckCircle2 className="h-5 w-5 text-primary mx-auto mb-1" />
              <p className="font-medium">Secure Withdrawals</p>
              <p className="text-xs text-muted-foreground">Protect your winnings</p>
            </div>
            <div>
              <CheckCircle2 className="h-5 w-5 text-primary mx-auto mb-1" />
              <p className="font-medium">PMLA Compliance</p>
              <p className="text-xs text-muted-foreground">Required by Indian law</p>
            </div>
            <div>
              <CheckCircle2 className="h-5 w-5 text-primary mx-auto mb-1" />
              <p className="font-medium">One-time Process</p>
              <p className="text-xs text-muted-foreground">Verify once, done forever</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current status details */}
      {kycStatus && !canSubmit && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isVerified
                ? <><CheckCircle2 className="h-5 w-5 text-green-500" /> Verified Details</>
                : <><Clock className="h-5 w-5 text-amber-500" /> Submitted Details</>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Full Name</span>
                <span className="font-medium">{kycStatus.fullName}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">PAN</span>
                <span className="font-mono font-medium">{kycStatus.panNumber}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Aadhaar</span>
                <span className="font-mono font-medium">{kycStatus.aadhaarNumber}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Documents</span>
                <div className="flex gap-2 text-xs">
                  <Badge variant={(kycStatus as any).hasAadhaarFront ? "default" : "secondary"} className="text-xs">
                    {(kycStatus as any).hasAadhaarFront ? "✓" : "✗"} Aadhaar Front
                  </Badge>
                  <Badge variant={(kycStatus as any).hasAadhaarBack ? "default" : "secondary"} className="text-xs">
                    {(kycStatus as any).hasAadhaarBack ? "✓" : "✗"} Aadhaar Back
                  </Badge>
                  <Badge variant={(kycStatus as any).hasPanDoc ? "default" : "secondary"} className="text-xs">
                    {(kycStatus as any).hasPanDoc ? "✓" : "✗"} PAN Card
                  </Badge>
                </div>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={isVerified ? "default" : "secondary"} className={isVerified ? "bg-green-500" : ""}>
                  {kycStatus.status}
                </Badge>
              </div>
              {kycStatus.submittedAt && (
                <p className="text-xs text-muted-foreground">
                  Submitted: {new Date(kycStatus.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Submission form */}
      {canSubmit && !submitted && (
        <Card>
          <CardHeader>
            <CardTitle>{kycStatus?.status === "rejected" ? "Resubmit KYC" : "Submit KYC Documents"}</CardTitle>
            <CardDescription>
              Upload clear photos of your Aadhaar card (front & back) and PAN card. All documents are stored encrypted.
            </CardDescription>
            {/* Progress bar */}
            <div className="mt-3">
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span>Completion</span>
                <span>{progress}/6 steps</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${(progress / 6) * 100}%` }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Personal details */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Personal Details</h3>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Full Name (as on PAN card)</label>
                <Input
                  placeholder="RAJESH KUMAR"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">PAN Number</label>
                <Input
                  placeholder="ABCDE1234F"
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="font-mono tracking-widest"
                />
                <p className="text-xs text-muted-foreground mt-1">Format: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)</p>
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Aadhaar Number</label>
                <Input
                  placeholder="1234 5678 9012"
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  className="font-mono tracking-widest"
                />
                <p className="text-xs text-muted-foreground mt-1">12-digit Aadhaar number (no spaces)</p>
              </div>
            </div>

            {/* Document uploads */}
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Document Photos</h3>

              <DocUpload
                label="Aadhaar Card — Front"
                hint="Photo of the front side showing your name, photo, and Aadhaar number"
                value={aadhaarFrontUrl}
                onChange={setAadhaarFrontUrl}
              />

              <DocUpload
                label="Aadhaar Card — Back"
                hint="Photo of the back side showing your address"
                value={aadhaarBackUrl}
                onChange={setAadhaarBackUrl}
              />

              <DocUpload
                label="PAN Card"
                hint="Photo of your PAN card showing your name, photo, PAN number, and date of birth"
                value={panUrl}
                onChange={setPanUrl}
              />
            </div>

            {/* Tips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-muted-foreground">
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                <span>Ensure all text is clearly readable and not blurry</span>
              </div>
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                <span>The full document should be visible within the frame</span>
              </div>
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                <span>Use good lighting — avoid glare and shadows</span>
              </div>
              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                <span>Accepted formats: JPG, PNG, PDF. Max 5 MB each</span>
              </div>
            </div>

            <div className="flex items-start gap-2 p-3 bg-muted rounded-lg text-xs text-muted-foreground">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>By submitting, you consent to One Pool verifying your identity in compliance with Indian PMLA/FEMA regulations. Documents are encrypted and used only for identity verification.</p>
            </div>

            <Button
              className="w-full"
              onClick={handleSubmit}
              disabled={submitKyc.isPending || !allDocsUploaded}
            >
              {submitKyc.isPending
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…</>
                : <><ShieldCheck className="mr-2 h-4 w-4" /> Submit for Verification</>}
            </Button>

            {!allDocsUploaded && (
              <p className="text-xs text-center text-muted-foreground">
                Upload all 3 document photos to enable submission
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {submitted && (
        <Card className="border-green-500/20 bg-green-500/5">
          <CardContent className="pt-6 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <h3 className="font-bold text-lg text-green-700">Documents Submitted!</h3>
            <p className="text-sm text-green-600 mt-1">Our team will review within 1–2 business days. You'll be notified once verified.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
