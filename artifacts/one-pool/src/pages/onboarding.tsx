import { useState } from "react";
import { useLocation } from "wouter";
import { useGetMe, useUpdateMyProfile } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, CheckCircle2, User, Phone, MapPin, Sparkles, Loader2 } from "lucide-react";

const INDIA_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman & Nicobar Islands", "Chandigarh", "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi", "Jammu & Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const STEPS = [
  { id: 1, label: "Your Info", icon: User },
  { id: 2, label: "Location", icon: MapPin },
  { id: 3, label: "All Set!", icon: Sparkles },
];

function StepDot({ step, current, done }: { step: typeof STEPS[0]; current: number; done: boolean }) {
  const Icon = step.icon;
  const isActive = step.id === current;
  const isPast = step.id < current || done;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`h-10 w-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
        isPast ? "bg-primary border-primary text-white" :
        isActive ? "border-primary bg-primary/10 text-primary" :
        "border-muted-foreground/30 bg-muted/30 text-muted-foreground"
      }`}>
        {isPast ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
      </div>
      <span className={`text-xs font-medium ${isActive ? "text-primary" : isPast ? "text-primary" : "text-muted-foreground"}`}>
        {step.label}
      </span>
    </div>
  );
}

export default function Onboarding() {
  const { data: user } = useGetMe();
  const updateProfile = useUpdateMyProfile();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [state, setState] = useState(user?.state ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Full name is required.";
    if (!phone.trim()) e.phone = "Phone number is required.";
    else if (!/^[6-9]\d{9}$/.test(phone.trim())) e.phone = "Enter a valid 10-digit Indian mobile number.";
    if (!dateOfBirth) e.dateOfBirth = "Date of birth is required.";
    else {
      const dob = new Date(dateOfBirth);
      const age = new Date().getFullYear() - dob.getFullYear();
      if (age < 18) e.dateOfBirth = "You must be at least 18 years old to participate.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Record<string, string> = {};
    if (!city.trim()) e.city = "City is required.";
    if (!state) e.state = "Please select your state.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleStep1Next = () => {
    if (validateStep1()) setStep(2);
  };

  const handleStep2Next = async () => {
    if (!validateStep2()) return;
    updateProfile.mutate(
      { data: { name: name.trim(), phone: phone.trim(), dateOfBirth, city: city.trim(), state, onboardingCompleted: true } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setStep(3);
        },
        onError: () => toast({ title: "Error", description: "Couldn't save your details. Please try again.", variant: "destructive" }),
      }
    );
  };

  const handleFinish = () => {
    setLocation("/dashboard");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
              <span className="text-white font-black text-lg">1</span>
            </div>
            <span className="text-2xl font-black text-primary tracking-tight">ONE POOL</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">Welcome aboard! 🎉</h1>
          <p className="text-muted-foreground text-sm mt-1">Let's get your account set up in 2 quick steps.</p>
        </div>

        {/* Step progress */}
        <div className="flex items-center justify-center gap-0 mb-8">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center">
              <StepDot step={s} current={step} done={step > s.id} />
              {i < STEPS.length - 1 && (
                <div className={`w-12 h-0.5 mx-1 mb-6 transition-all duration-300 ${step > s.id ? "bg-primary" : "bg-muted-foreground/20"}`} />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-border shadow-xl overflow-hidden">
          {/* Step 1: Personal info */}
          {step === 1 && (
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-3 pb-2 border-b border-border">
                <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Personal Details</h2>
                  <p className="text-xs text-muted-foreground">Used for prize disbursements and KYC</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-sm font-semibold">Full Name <span className="text-destructive">*</span></Label>
                <Input
                  id="name"
                  placeholder="As it appears on your Aadhaar / PAN"
                  value={name}
                  onChange={(e) => { setName(e.target.value); setErrors(p => ({ ...p, name: "" })); }}
                  className={errors.name ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm font-semibold">Mobile Number <span className="text-destructive">*</span></Label>
                <div className="flex gap-2">
                  <div className="flex items-center justify-center border rounded-md px-3 bg-muted text-sm font-medium text-muted-foreground w-16 shrink-0">
                    🇮🇳 +91
                  </div>
                  <Input
                    id="phone"
                    placeholder="10-digit mobile"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setErrors(p => ({ ...p, phone: "" })); }}
                    className={errors.phone ? "border-destructive focus-visible:ring-destructive" : ""}
                  />
                </div>
                {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
                <p className="text-xs text-muted-foreground">Used to notify you about winnings via SMS</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dob" className="text-sm font-semibold">Date of Birth <span className="text-destructive">*</span></Label>
                <Input
                  id="dob"
                  type="date"
                  max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split("T")[0]}
                  value={dateOfBirth}
                  onChange={(e) => { setDateOfBirth(e.target.value); setErrors(p => ({ ...p, dateOfBirth: "" })); }}
                  className={errors.dateOfBirth ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.dateOfBirth && <p className="text-xs text-destructive">{errors.dateOfBirth}</p>}
                <p className="text-xs text-muted-foreground">Must be 18+ to participate in prize draws</p>
              </div>

              <Button className="w-full h-11 font-bold text-base" onClick={handleStep1Next}>
                Continue <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Step 2: Location */}
          {step === 2 && (
            <div className="p-6 space-y-5">
              <div className="flex items-center gap-3 pb-2 border-b border-border">
                <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Your Location</h2>
                  <p className="text-xs text-muted-foreground">Helps us comply with state-level gaming regulations</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="city" className="text-sm font-semibold">City <span className="text-destructive">*</span></Label>
                <Input
                  id="city"
                  placeholder="e.g. Mumbai, Bengaluru, Delhi"
                  value={city}
                  onChange={(e) => { setCity(e.target.value); setErrors(p => ({ ...p, city: "" })); }}
                  className={errors.city ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.city && <p className="text-xs text-destructive">{errors.city}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="state" className="text-sm font-semibold">State / UT <span className="text-destructive">*</span></Label>
                <Select value={state} onValueChange={(v) => { setState(v); setErrors(p => ({ ...p, state: "" })); }}>
                  <SelectTrigger id="state" className={errors.state ? "border-destructive focus:ring-destructive" : ""}>
                    <SelectValue placeholder="Select your state" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {INDIA_STATES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.state && <p className="text-xs text-destructive">{errors.state}</p>}
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                  ⚠️ Prize draws are not available in Andhra Pradesh, Telangana, Tamil Nadu, Kerala, or Assam due to local regulations.
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button className="flex-1 h-11 font-bold" onClick={handleStep2Next} disabled={updateProfile.isPending}>
                  {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Finish Setup
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Done */}
          {step === 3 && (
            <div className="p-8 text-center space-y-5">
              <div className="flex items-center justify-center">
                <div className="relative">
                  <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
                    <Sparkles className="h-10 w-10 text-primary" />
                  </div>
                  <div className="absolute -top-1 -right-1 h-7 w-7 rounded-full bg-green-500 flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4 text-white" />
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-black text-foreground">You're all set, {name.split(" ")[0]}! 🎉</h2>
                <p className="text-muted-foreground text-sm mt-2">Your profile is complete. You're ready to play and win.</p>
              </div>

              <div className="bg-muted/40 rounded-xl p-4 space-y-2 text-left">
                {[
                  { emoji: "🎟️", text: "Subscribe to get daily lottery tickets" },
                  { emoji: "🎮", text: "Play daily games for bonus tickets" },
                  { emoji: "🏆", text: "Winners drawn every day at 8 PM IST" },
                ].map(({ emoji, text }) => (
                  <div key={text} className="flex items-center gap-3 text-sm">
                    <span className="text-base">{emoji}</span>
                    <span className="text-muted-foreground">{text}</span>
                  </div>
                ))}
              </div>

              <Button className="w-full h-12 font-bold text-base" onClick={handleFinish}>
                Go to My Dashboard <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground mt-5">
          By continuing you agree to our{" "}
          <a href="/terms" className="underline hover:text-primary">Terms of Service</a>{" "}
          and{" "}
          <a href="/privacy" className="underline hover:text-primary">Privacy Policy</a>.
        </p>
      </div>
    </div>
  );
}
