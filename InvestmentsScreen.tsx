import React, { useState } from "react";
import { TrendingUp, ArrowUpRight, ShieldCheck, Landmark, Briefcase, Plus, Coins, Zap, CheckCircle, Flame, Building, ArrowDownRight, RefreshCw, ChevronLeft, ChevronRight, KeyRound, Eye, EyeOff, X } from "lucide-react";
import { UserProfile, UserInvestment, InvestmentSettings } from "../types";
import { fmtMoney } from "../utils";
import { INITIAL_PROPERTIES, Property, getPropertyImages } from "./InvestmentProperties";

interface InvestmentsScreenProps {
  user: UserProfile;
  dark: boolean;
  investmentSettings?: InvestmentSettings;
  onUpdateState: (modifier: (s: any) => any) => void;
  onAddTransaction: (tx: any) => void;
  onAddNotification: (notif: any) => void;
  initialTab?: "portfolio" | "bitcoin" | "properties";
  enabledTabTypes?: ("checking" | "investment" | "bitcoin")[];
}

interface AssetOption {
  id: string;
  name: string;
  type: "STOCKS" | "BONDS" | "CRYPTO" | "REAL_ESTATE";
  rate: string;
  description: string;
  minAmount: number;
}

export function InvestmentsScreen({
  user,
  dark,
  investmentSettings,
  onUpdateState,
  onAddTransaction,
  onAddNotification,
  initialTab,
  enabledTabTypes,
}: InvestmentsScreenProps) {
  const [investInputAmount, setInvestInputAmount] = useState<string>("");
  const [selectedAssetId, setSelectedAssetId] = useState<string>("s-p-500");

  // Manual Funding States
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [receiptFileName, setReceiptFileName] = useState<string>("");
  const [dragOver, setDragOver] = useState<boolean>(false);

  // Security PIN states
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [enteredPin, setEnteredPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPinValue, setShowPinValue] = useState(false);
  const [pinActionCallback, setPinActionCallback] = useState<(() => void) | null>(null);
  const [pinModalAmount, setPinModalAmount] = useState<number>(0);

  const allowedTabs = enabledTabTypes || user.enabledAccounts || ["checking", "investment", "bitcoin"];

  const getStartingTab = (): "portfolio" | "bitcoin" | "properties" => {
    if (initialTab) {
      if ((initialTab === "portfolio" || initialTab === "properties") && allowedTabs.includes("investment")) {
        return initialTab;
      }
      if (initialTab === "bitcoin" && allowedTabs.includes("bitcoin")) {
        return initialTab;
      }
    }
    if (allowedTabs.includes("investment")) return "portfolio";
    if (allowedTabs.includes("bitcoin")) return "bitcoin";
    return "portfolio";
  };

  const [fundingTab, setFundingTab] = useState<"portfolio" | "bitcoin" | "properties">(getStartingTab);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [liquidateSuccessMsg, setLiquidateSuccessMsg] = useState<string | null>(null);
  
  const [properties] = useState<Property[]>(() => {
    try {
      const saved = localStorage.getItem("valora_properties");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const validated = parsed.filter((p: any) => p && typeof p === "object" && p.id && p.name && typeof p.price === "number");
          if (validated.length > 0) {
            // Keep custom props created by the user (not in INITIAL_PROPERTIES)
            const customProperties = validated.filter((p: any) => !INITIAL_PROPERTIES.some(ip => ip.id === p.id));
            // For core properties in INITIAL_PROPERTIES, merge them but prioritize codebase updates
            const mergedCoreProperties = INITIAL_PROPERTIES.map(coreProp => {
              const matchedProp = validated.find((p: any) => p.id === coreProp.id);
              if (matchedProp) {
                return {
                  ...matchedProp,
                  name: coreProp.name,
                  type: coreProp.type,
                  category: coreProp.category,
                  location: coreProp.location,
                  imageUrl: coreProp.imageUrl,
                  imageUrls: coreProp.imageUrls,
                  price: coreProp.price,
                  durationMonths: coreProp.durationMonths,
                  expectedMonthlyProfit: coreProp.expectedMonthlyProfit,
                  expectedAnnualProfit: coreProp.expectedAnnualProfit,
                  roiPercentage: coreProp.roiPercentage,
                  description: coreProp.description,
                  features: coreProp.features,
                  riskLevel: coreProp.riskLevel
                };
              }
              return coreProp;
            });
            return [...mergedCoreProperties, ...customProperties];
          }
        }
      }
    } catch (e) {
      console.error("Valora Investments Screen: properties fetch error", e);
    }
    return INITIAL_PROPERTIES;
  });
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(() => {
    return INITIAL_PROPERTIES[0]?.id || "";
  });
  const [propertyPictureIndexes, setPropertyPictureIndexes] = useState<Record<string, number>>({});

  const activeDailyRate = investmentSettings?.portfolioDailyPercentage ?? 1.5;
  const activeDuration = investmentSettings?.portfolioDurationDays ?? 30;
  const activeBtcDailyRate = investmentSettings?.bitcoinDailyPercentage ?? 2.0;
  const activeBtcDuration = investmentSettings?.bitcoinDurationDays ?? 30;
  const activeBoostRate = investmentSettings?.instantFundingBonusPercentage ?? 5.5;

  const isManualFundingAsset = (): boolean => {
    return true; // Stop direct self-funding completely! All must go through manual bank transfer / wallet deposit proof workflow
  };

  // High-fidelity available investment assets with dynamic administrative rates
  const ASSETS: AssetOption[] = [
    {
      id: "s-p-500",
      name: "S&P 500® Blue-Chip Index",
      type: "STOCKS",
      rate: `${activeDailyRate.toFixed(2)}% Daily (${(activeDailyRate * activeDuration).toFixed(1)}% Yield)`,
      description: `Direct exposure to United States' top five hundred blue-chip equities compounded over ${activeDuration} days.`,
      minAmount: 500
    },
    {
      id: "us-bonds",
      name: "US Fed Treasury 10Y Bond",
      type: "BONDS",
      rate: `${(activeDailyRate * 0.8).toFixed(2)}% Daily (${((activeDailyRate * 0.8) * activeDuration).toFixed(1)}% Guarantee)`,
      description: `Sovereign debt interest reserves backed by United States Government credit. Compounded for ${activeDuration} days.`,
      minAmount: 1000
    },
    {
      id: "manhattan-re",
      name: "Manhattan Commercial Real Estate ETF",
      type: "REAL_ESTATE",
      rate: `${(activeDailyRate * 0.9).toFixed(2)}% Daily (${((activeDailyRate * 0.9) * activeDuration).toFixed(1)}% Rental APY)`,
      description: `Yielding premium logistics centers, luxury residences, and retail complexes in Manhattan New York. Returns paid out in ${activeDuration} days.`,
      minAmount: 2500
    },
    {
      id: "us-ai",
      name: "Valora Managed Tech Index",
      type: "STOCKS",
      rate: `${(activeDailyRate * 1.25).toFixed(2)}% Daily (${((activeDailyRate * 1.25) * activeDuration).toFixed(1)}% Active Yield)`,
      description: `Risk-adjusted active capital leveraging machine-learning optimization inside NASDAQ-100 high-growth US tech equities. Returns mature in ${activeDuration} days.`,
      minAmount: 100
    }
  ];

  const hasInvestmentAccount = user.investmentBalance !== undefined;
  const currentInvestments = user.investmentsList || [];
  const activeInvestments = currentInvestments.filter(inv => inv.status === "ACTIVE");

  const handleApplyAccount = () => {
    onUpdateState((s: any) => {
      const users = s.users.map((u: any) => {
        if (u.id === user.id) {
          return {
            ...u,
            investmentBalance: 0,
            investmentsList: []
          };
        }
        return u;
      });
      return { ...s, users };
    });

    const notif = {
      id: "notif-inv-" + Math.floor(Math.random() * 10000),
      userId: user.id,
      title: "Wealth Portfolio Activated",
      body: "Institutional Investment and Wealth subaccounts successfully provisioned. Real-time US clearances active.",
      read: false,
      date: new Date().toISOString()
    };
    onAddNotification(notif);
  };

  const handleBuyAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (user.checkingFrozen) {
      alert("Transaction Declined: Your premium liquid checking account is frozen by governance compliance. Asset procurement is temporarily suspended.");
      return;
    }
    if ((fundingTab === "portfolio" || fundingTab === "properties") && user.investmentFrozen) {
      alert("Transaction Declined: Your wealth investment portfolio account is frozen by governance compliance.");
      return;
    }
    if (fundingTab === "bitcoin" && user.bitcoinFrozen) {
      alert("Transaction Declined: Your sovereign bitcoin cold storage vault is frozen by governance compliance.");
      return;
    }
    const amt = parseFloat(investInputAmount);
    if (isNaN(amt) || amt <= 0) {
      alert("Please specify a valid dollar amount");
      return;
    }
    if (isManualFundingAsset()) {
      if (!paymentRef.trim()) {
        alert("Please provide your payment reference / transfer hash / wire memo for verification.");
        return;
      }

      const getAssetType = () => {
        if (fundingTab === "bitcoin") return "BITCOIN" as const;
        if (fundingTab === "properties") return "REAL_ESTATE" as const;
        const selectedAsset = ASSETS.find(a => a.id === selectedAssetId);
        return (selectedAsset?.type || "REAL_ESTATE") as "BITCOIN" | "REAL_ESTATE" | "STOCKS" | "BONDS" | "CRYPTO";
      };
      const assetType = getAssetType();

      const assetName = fundingTab === "bitcoin" 
        ? "Sovereign Bitcoin" 
        : fundingTab === "properties" 
          ? (properties.find(p => p.id === selectedPropertyId)?.name || "Direct Real Estate")
          : (ASSETS.find(a => a.id === selectedAssetId)?.name || "Investment Portfolio");

      const assetId = fundingTab === "bitcoin"
        ? "bitcoin"
        : fundingTab === "properties"
          ? selectedPropertyId
          : selectedAssetId;

      const yieldRate = fundingTab === "bitcoin"
        ? `+${activeBtcDailyRate.toFixed(2)}% Daily`
        : fundingTab === "properties"
          ? `${properties.find(p => p.id === selectedPropertyId)?.roiPercentage || "8.5"}% APY`
          : (ASSETS.find(a => a.id === selectedAssetId)?.rate || "Portfolio APY");

      const tx = {
        id: "VFB-MANUAL-" + Math.floor(100000 + Math.random() * 900000),
        fromUserId: user.id,
        toUserId: "EXTERNAL",
        fromName: user.name,
        toName: `Manual Funding: ${assetName}`,
        fromAccountNumber: user.accountNumber,
        toAccountNumber: fundingTab === "bitcoin" ? "BTC-CUSTODY-POOL" : fundingTab === "properties" ? "REAL-ESTATE-CUSTODY-POOL" : "PORTFOLIO-CUSTODY-POOL",
        amount: amt,
        note: `Pending manual clearance for ${assetName}. (Ref: ${paymentRef})`,
        date: new Date().toISOString(),
        status: "Pending" as const,
        transactionType: "Investment Funding Request",
        recipientBank: fundingTab === "bitcoin" ? "Sovereign Bitcoin Custody" : fundingTab === "properties" ? "Valora Premium Real Estate Custody" : "Valora Institutional Custody Services",
        fromBank: "External Manual Deposit",
        timeZone: "CET (UTC+1)",
        processingFee: 0,
        serviceCharge: 0,
        totalAmount: amt,
        ipAddress: "178.238.165.73",

        isInvestmentFunding: true,
        fundingAssetType: assetType,
        fundingAssetId: assetId,
        fundingAssetName: assetName,
        fundingYieldRate: yieldRate,
        paymentReference: paymentRef,
        receiptFileName: receiptFileName || "receipt_reference.pdf"
      };

      onAddTransaction(tx);

      const notif = {
        id: "notif-manual-funding-" + Math.floor(Math.random() * 10000),
        userId: user.id,
        title: "Funding Request Enqueued",
        body: `Your manual payment reference of ${fmtMoney(amt)} for ${assetName} has been submitted for administrative audit and compliance clearing.`,
        read: false,
        date: new Date().toISOString()
      };
      onAddNotification(notif);

      setSuccessMsg(`Manual funding proof submitted! Once our clearing team verifies the payment (${fmtMoney(amt)}), your position in ${assetName} will be credited.`);
      setInvestInputAmount("");
      setPaymentRef("");
      setReceiptFileName("");
      setTimeout(() => setSuccessMsg(null), 8000);
      return;
    }

    if (amt > user.balance) {
      alert("Insufficient funds in your checked liquid wallet.");
      return;
    }

    const runPurchase = () => {

    if (fundingTab === "portfolio") {
      const selectedAsset = ASSETS.find(a => a.id === selectedAssetId);
      if (!selectedAsset) return;

      if (amt < selectedAsset.minAmount) {
        alert(`The clearing threshold for ${selectedAsset.name} is ${fmtMoney(selectedAsset.minAmount)}.`);
        return;
      }

      // Calculate investment values including boot bonuses
      const bonusPct = activeBoostRate;
      const bonusAmt = amt * (bonusPct / 100);
      const startingVal = amt + bonusAmt;

      // Process Purchase
      onUpdateState((s: any) => {
        const users = s.users.map((u: any) => {
          if (u.id === user.id) {
            const prevBalance = u.balance || 0;
            const prevInvBalance = u.investmentBalance || 0;
            const newList = u.investmentsList || [];

            const newInvestItem: UserInvestment = {
              id: "INV-ITEM-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
              assetId: selectedAsset.id,
              assetName: selectedAsset.name,
              assetType: selectedAsset.type,
              investedAmount: amt,
              currentValue: startingVal, // Boosted starting value!
              yieldRate: selectedAsset.rate,
              date: new Date().toISOString(),
              status: "ACTIVE"
            };

            return {
              ...u,
              balance: prevBalance - amt,
              investmentBalance: prevInvBalance + startingVal,
              investmentsList: [newInvestItem, ...newList]
            };
          }
          return u;
        });
        return { ...s };
      });

      // Add transaction ledger entry
      const tx = {
        id: "VFB-INV-" + Math.floor(100000 + Math.random() * 900000),
        fromUserId: user.id,
        toUserId: "EXTERNAL",
        fromName: user.name,
        toName: `Portfolio: ${selectedAsset.name}`,
        fromAccountNumber: user.accountNumber,
        toAccountNumber: `PORTFOLIO-LEDGER-${selectedAsset.id.toUpperCase()}`,
        amount: amt,
        note: `Capital Investment: Buy ${selectedAsset.name} (Includes +${bonusPct}% Instantly Cleared Market Incentive of ${fmtMoney(bonusAmt)})`,
        date: new Date().toISOString(),
        status: "Successful",
        transactionType: "Asset Purchase Clearance",
        recipientBank: "Valora Private Asset Management",
        fromBank: "Valora Private Bank",
        timeZone: "CET (UTC+1)",
        processingFee: 0,
        serviceCharge: 0,
        totalAmount: amt,
        ipAddress: "178.238.165.73"
      };
      onAddTransaction(tx);

      // Notification
      const notif = {
        id: "notif-inv-buy-" + Math.floor(Math.random() * 10000),
        userId: user.id,
        title: "Asset Purchase Cleared",
        body: `Successfully invested ${fmtMoney(amt)} in ${selectedAsset.name}. Administrative balance match +${bonusPct}% booster added.`,
        read: false,
        date: new Date().toISOString()
      };
      onAddNotification(notif);

      setSuccessMsg(`Asset purchased successfully! ${fmtMoney(amt)} was allocated with +${bonusPct}% market booster (${fmtMoney(bonusAmt)}) added instantly.`);
      setInvestInputAmount("");
      setTimeout(() => setSuccessMsg(null), 5000);

    } else if (fundingTab === "properties") {
      const selectedProperty = properties.find(p => p.id === selectedPropertyId);
      if (!selectedProperty) return;

      if (amt < 1000) {
        alert("The minimum investment amount in trophy real estate is $1,000.");
        return;
      }

      // Calculate investment values including boot bonuses
      const bonusPct = activeBoostRate;
      const bonusAmt = amt * (bonusPct / 100);
      const startingVal = amt + bonusAmt;

      // Process Purchase
      onUpdateState((s: any) => {
        const users = s.users.map((u: any) => {
          if (u.id === user.id) {
            const prevBalance = u.balance || 0;
            const prevInvBalance = u.investmentBalance || 0;
            const newList = u.investmentsList || [];

            const newInvestItem: UserInvestment = {
              id: "INV-REAL-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
              assetId: selectedProperty.id,
              assetName: selectedProperty.name,
              assetType: "REAL_ESTATE",
              investedAmount: amt,
              currentValue: startingVal, // Boosted starting value!
              yieldRate: `${selectedProperty.roiPercentage}% Annual Yield`,
              date: new Date().toISOString(),
              status: "ACTIVE"
            };

            return {
              ...u,
              balance: prevBalance - amt,
              investmentBalance: prevInvBalance + startingVal,
              investmentsList: [newInvestItem, ...newList]
            };
          }
          return u;
        });
        return { ...s };
      });

      // Add transaction ledger entry
      const tx = {
        id: "VFB-REAL-" + Math.floor(100000 + Math.random() * 900000),
        fromUserId: user.id,
        toUserId: "EXTERNAL",
        fromName: user.name,
        toName: `Fractional: ${selectedProperty.name}`,
        fromAccountNumber: user.accountNumber,
        toAccountNumber: `CUSTODY-REAL-${selectedProperty.id.toUpperCase()}`,
        amount: amt,
        note: `Fractional Estate Acquisition: Rent-To-Yield index in ${selectedProperty.name} (${selectedProperty.location}). Includes +${bonusPct}% custody match booster of ${fmtMoney(bonusAmt)}.`,
        date: new Date().toISOString(),
        status: "Successful",
        transactionType: "Sovereign Asset Buy-In",
        recipientBank: "Valora Premium Real Estate Custody",
        fromBank: "Valora Private Bank",
        timeZone: "CET (UTC+1)",
        processingFee: 0,
        serviceCharge: 0,
        totalAmount: amt,
        ipAddress: "178.238.165.73"
      };
      onAddTransaction(tx);

      // Notification
      const notif = {
        id: "notif-prop-buy-" + Math.floor(Math.random() * 10000),
        userId: user.id,
        title: "Estate Investment Cleared",
        body: `Approved fractional buy-in of ${fmtMoney(amt)} in ${selectedProperty.name} at ${selectedProperty.location}. Welcome to premium high-yield real estate custody.`,
        read: false,
        date: new Date().toISOString()
      };
      onAddNotification(notif);

      setSuccessMsg(`Fractional investment complete! ${fmtMoney(amt)} was allocated to ${selectedProperty.name} with +${bonusPct}% matched booster added instantly.`);
      setInvestInputAmount("");
      setTimeout(() => setSuccessMsg(null), 5000);

    } else {
      // BTC Vault Funding
      const bonusPct = activeBoostRate;
      const btcPrice = 68500; // Reference BTC spot price
      const bonusAmt = amt * (bonusPct / 100);
      const totalUSDValue = amt + bonusAmt;
      const btcPurchased = totalUSDValue / btcPrice;

      // Process Bitcoin Purchase
      onUpdateState((s: any) => {
        const users = s.users.map((u: any) => {
          if (u.id === user.id) {
            const prevBalance = u.balance || 0;
            const prevBtc = u.bitcoinBalance || 0;

            return {
              ...u,
              balance: prevBalance - amt,
              bitcoinBalance: Math.round((prevBtc + btcPurchased) * 100000) / 100000
            };
          }
          return u;
        });
        return { ...s };
      });

      // Add transaction ledger entry
      const tx = {
        id: "VFB-BTC-" + Math.floor(100000 + Math.random() * 900000),
        fromUserId: user.id,
        toUserId: "EXTERNAL",
        fromName: user.name,
        toName: "Bitcoin Secured Sovereign Vault",
        fromAccountNumber: user.accountNumber,
        toAccountNumber: "BITCOIN-SECURE-VAULT-MAIN",
        amount: amt,
        note: `Secure Bitcoin Credit (Acquired ${btcPurchased.toFixed(5)} BTC at $68,500/BTC rate, includes +${bonusPct}% administrative booster of ${fmtMoney(bonusAmt)})`,
        date: new Date().toISOString(),
        status: "Successful",
        transactionType: "Sovereign Asset Buy-In",
        recipientBank: "Valora Brokerage & Wealth Clearinghouse",
        fromBank: "Valora Private Bank",
        timeZone: "CET (UTC+1)",
        processingFee: 0,
        serviceCharge: 0,
        totalAmount: amt,
        ipAddress: "178.238.165.73"
      };
      onAddTransaction(tx);

      // Notification
      const notif = {
        id: "notif-btc-buy-" + Math.floor(Math.random() * 10000),
        userId: user.id,
        title: "Bitcoin Vault Funded",
        body: `Approved purchase of ${btcPurchased.toFixed(5)} BTC credited instantly to secure vault. APY compounding activated.`,
        read: false,
        date: new Date().toISOString()
      };
      onAddNotification(notif);

      setSuccessMsg(`Bitcoin subaccount funded successfully! ${btcPurchased.toFixed(5)} BTC credited ($${amt.toLocaleString()} principal with +${bonusPct}% booster added).`);
      setInvestInputAmount("");
      setTimeout(() => setSuccessMsg(null), 5000);
    }

    };

    setEnteredPin("");
    setPinError("");
    setPinModalAmount(amt);
    setPinActionCallback(() => runPurchase);
    setIsPinModalOpen(true);
  };

  const handleLiquidateAsset = (item: UserInvestment) => {
    if (user.checkingFrozen) {
      alert("Withdrawal Denied: Liquid checking balance route is frozen. Liquidation cannot settle.");
      return;
    }
    if (user.investmentFrozen) {
      alert("Withdrawal Denied: Wealth investment portfolio is frozen.");
      return;
    }
    if (item.status === "LIQUIDATED") return;

    const value = item.currentValue;

    const runLiquidation = () => {

    // Process Liquidation
    onUpdateState((s: any) => {
      const users = s.users.map((u: any) => {
        if (u.id === user.id) {
          const prevBalance = u.balance || 0;
          const prevInvBalance = u.investmentBalance || 0;
          const list = u.investmentsList || [];

          const updatedList = list.map((inv: UserInvestment) => {
            if (inv.id === item.id) {
              return { ...inv, status: "LIQUIDATED" as const };
            }
            return inv;
          });

          return {
            ...u,
            balance: prevBalance + value,
            investmentBalance: Math.max(0, prevInvBalance - item.investedAmount),
            investmentsList: updatedList
          };
        }
        return u;
      });
      return { ...s };
    });

    // Add transaction ledger entry
    const tx = {
      id: "VFB-LIQ-" + Math.floor(100000 + Math.random() * 900000),
      fromUserId: "EXTERNAL",
      toUserId: user.id,
      fromName: `Liquidated: ${item.assetName}`,
      toName: user.name,
      fromAccountNumber: `PORTFOLIO-LEDGER-${item.assetId.toUpperCase()}`,
      toAccountNumber: user.accountNumber,
      amount: value,
      note: `Capital Liquidation Clearance: Sell ${item.assetName}`,
      date: new Date().toISOString(),
      status: "Successful",
      transactionType: "Asset Liquidation clearance",
      recipientBank: "Valora Private Bank",
      fromBank: "Valora Private Asset Management",
      timeZone: "CET (UTC+1)",
      processingFee: 0,
      serviceCharge: 0,
      totalAmount: value,
      ipAddress: "178.238.165.73"
    };
    onAddTransaction(tx);

    // Notification
    const notif = {
      id: "notif-inv-liq-" + Math.floor(Math.random() * 10000),
      userId: user.id,
      title: "Asset Liquidation Cleared",
      body: `Liquidated ${fmtMoney(value)} from ${item.assetName}. Capital cleared directly back to checked checking route.`,
      read: false,
      date: new Date().toISOString()
    };
    onAddNotification(notif);

    setLiquidateSuccessMsg(`Successfully cleared ${fmtMoney(value)} holdings to Checking.`);
    setTimeout(() => setLiquidateSuccessMsg(null), 5000);
    };

    setEnteredPin("");
    setPinError("");
    setPinModalAmount(value);
    setPinActionCallback(() => runLiquidation);
    setIsPinModalOpen(true);
  };

  return (
    <div className="px-6 py-8 bg-brand-red text-white min-h-[85vh] animate-[fadeIn_0.2s_ease-out] select-none space-y-6">
      {/* Dynamic 3-Axis Balance Overview Header */}
      <div className="p-6 bg-black/30 border-2 border-white rounded-none mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Briefcase size={18} className="text-white" />
          <h4 className="text-xs font-black uppercase tracking-widest text-white">
            Sovereign Asset Allocation Overview
          </h4>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-white/10 rounded-none border border-white/20">
            <span className="text-[10px] font-black text-white block uppercase tracking-wider">Liquid Checked</span>
            <span className="text-sm font-mono font-black text-white block break-words mt-1">{fmtMoney(user.balance)}</span>
          </div>
          <div className="p-3 bg-white/10 rounded-none border border-white/20">
            <span className="text-[10px] font-black text-white block uppercase tracking-wider">Bitcoin Vault</span>
            <span className="text-sm font-mono font-black text-white block break-words mt-1">{(user.bitcoinBalance ?? 0).toFixed(4)} BTC</span>
          </div>
          <div className="p-3 bg-white/10 rounded-none border border-white/20">
            <span className="text-[10px] font-black text-white block uppercase tracking-wider">Portfolios</span>
            <span className="text-sm font-mono font-black text-white block break-words mt-1">{fmtMoney(user.investmentBalance ?? 0)}</span>
          </div>
        </div>
      </div>

      {!hasInvestmentAccount ? (
        /* APPLICATION WORKSPACE ENTRY GATEWAY */
        <div className="p-8 text-center border-2 border-white bg-black/40 rounded-none">
          <div className="w-14 h-14 rounded-none bg-white text-brand-red flex items-center justify-center mx-auto mb-5 border-2 border-brand-red">
            <TrendingUp size={28} />
          </div>
          <h3 className="text-base font-black uppercase tracking-wider text-white">
            Open Wealth Portfolio Account
          </h3>
          <p className="text-xs leading-relaxed text-slate-100 mt-3 max-w-sm mx-auto font-bold">
            Leverage sovereign asset allocations. Activate your private wealth subaccount to trade blue-chip equities, treasury bond guarantees, and prime commercial complexes.
          </p>

          <div className="rounded-none bg-black/30 border border-white/20 p-4 mt-5 text-left space-y-3 text-xs text-slate-200 font-bold">
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={14} className="text-white shrink-0" />
              <span>Full compliance with SEC & FDIC asset custody directives.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Coins size={14} className="text-white shrink-0" />
              <span>Purchase assets directly from your checking holdings.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Zap size={14} className="text-white shrink-0" />
              <span>Instant 24/7 liquidation clearance back to liquid cash.</span>
            </div>
          </div>

          <button
            onClick={handleApplyAccount}
            className="w-full mt-6 py-4 bg-white hover:bg-slate-100 text-brand-red font-black text-xs uppercase tracking-widest rounded-none transition-all cursor-pointer shadow-lg font-black"
          >
            Apply & Activate Account
          </button>
        </div>
      ) : (
        /* INSTANT HIGH-YIELD TRADING OFFICE */
        <div className="space-y-6">
          {/* Active Allocations Portfolio */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Active Wealth Assets
              </h3>
              <span className="text-xs font-black bg-white text-brand-red px-3 py-1 rounded-none">
                {activeInvestments.length} Active Positions
              </span>
            </div>

            {liquidateSuccessMsg && (
              <div className="p-3 mb-3 bg-emerald-500 text-white text-xs font-black rounded-none border-2 border-white flex items-center gap-2 animate-[fadeIn_0.2s]">
                <CheckCircle size={14} />
                <span>{liquidateSuccessMsg}</span>
              </div>
            )}

            {activeInvestments.length === 0 ? (
              <div className="p-6 text-center rounded-none border-2 border-dashed border-white/40 bg-black/20">
                <p className="text-xs text-slate-200 font-bold leading-relaxed">
                  Your investment subaccount is empty.<br />Allocate funds below to build institutional wealth.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeInvestments.map((inv) => {
                  let badgeCol = "bg-white/20 text-white border-white/30";
                  if (inv.assetType === "BONDS") badgeCol = "bg-white/25 text-white border-white/40";
                  if (inv.assetType === "REAL_ESTATE") badgeCol = "bg-white/30 text-white border-white/50";
                  
                  return (
                    <div 
                      key={inv.id}
                      className="p-4 bg-black/25 border-2 border-white/30 rounded-none flex justify-between items-center transition-all hover:border-white"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-none border ${badgeCol}`}>
                            {inv.assetType}
                          </span>
                          <span className="text-xs text-emerald-400 font-black">{inv.yieldRate}</span>
                        </div>
                        <h4 className="text-sm font-black text-white uppercase mt-1.5">
                          {inv.assetName}
                        </h4>
                        <p className="text-xs text-slate-200 font-bold mt-1">
                          Purchase Price: {fmtMoney(inv.investedAmount)} &bull; Date: {new Date(inv.date).toLocaleDateString("en-US", { timeZone: "America/New_York" })}
                        </p>
                      </div>

                      <div className="text-right flex flex-col items-end">
                        <span className="text-sm font-black text-white">{fmtMoney(inv.currentValue)}</span>
                        <button
                          onClick={() => handleLiquidateAsset(inv)}
                          className="mt-2 pb-0.5 border-b-2 border-white hover:text-slate-100 text-white text-[10px] font-black uppercase tracking-wide cursor-pointer leading-tight"
                        >
                          Liquidate
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Secure Allocation Procurement Panel */}
          <div className="p-6 rounded-none bg-black/30 text-white relative overflow-hidden border-2 border-white shadow-xl">
            {/* Visual background element */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />

            <div className="relative flex items-center justify-between border-b-2 border-white/20 pb-3 mb-5">
              <div>
                <span className="text-[10px] text-white font-black uppercase tracking-wider block">Trading Office</span>
                <h4 className="text-sm font-black uppercase tracking-wider">Allocate Capital Reserve</h4>
              </div>
              <ShieldCheck size={18} className="text-white" />
            </div>

            {/* Dynamic Funding Toggle Tab */}
            <div className="flex bg-white/10 p-1 rounded-none mb-5 gap-1 border border-white/20">
              <button
                type="button"
                onClick={() => {
                  setFundingTab("portfolio");
                  setSuccessMsg(null);
                }}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-none transition-all ${
                  fundingTab === "portfolio"
                    ? "bg-white text-brand-red shadow-md"
                    : "text-white hover:bg-white/5"
                }`}
              >
                Portfolios
              </button>
              <button
                type="button"
                onClick={() => {
                  setFundingTab("bitcoin");
                  setSuccessMsg(null);
                }}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-none transition-all ${
                  fundingTab === "bitcoin"
                    ? "bg-white text-brand-red shadow-md"
                    : "text-white hover:bg-white/5"
                }`}
              >
                Bitcoin
              </button>
              <button
                type="button"
                onClick={() => {
                  setFundingTab("properties");
                  setSuccessMsg(null);
                }}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-none transition-all ${
                  fundingTab === "properties"
                    ? "bg-white text-brand-red shadow-md"
                    : "text-white hover:bg-white/5"
                }`}
              >
                Real Estate
              </button>
            </div>

            {successMsg && (
              <div className="p-3 mb-4 bg-teal-500/20 text-teal-300 text-[11px] font-semibold rounded-xl border border-teal-500/30 flex items-center gap-2 animate-[fadeIn_0.2s]">
                <CheckCircle size={12} className="text-teal-400" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleBuyAsset} className="space-y-5">
              {fundingTab === "portfolio" ? (
                <div>
                  <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-2">
                    1. Select Portfolio Asset
                  </label>
                  <p className="text-xs text-white bg-white/10 px-3 py-1.5 rounded-none font-bold mb-3 flex items-center gap-1.5 border border-white/20">
                    <Zap size={12} className="text-amber-400" /> Active Multi-Asset Incentive: +{activeBoostRate.toFixed(1)}% extra credited funds instantly!
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {ASSETS.map((ast) => {
                      const selected = selectedAssetId === ast.id;
                      return (
                        <div
                          key={ast.id}
                          onClick={() => setSelectedAssetId(ast.id)}
                          className={`p-4 rounded-none border-2 cursor-pointer transition-all ${
                            selected 
                              ? "bg-black/40 border-white text-white" 
                              : "bg-black/10 border-white/25 hover:bg-black/25 text-white"
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-xs font-black text-amber-400 uppercase">{ast.rate} APY</span>
                              <h5 className="text-sm font-black uppercase text-white mt-1">{ast.name}</h5>
                            </div>
                            <input 
                              type="radio" 
                              checked={selected} 
                              readOnly
                              className="cursor-pointer accent-white mt-1 w-4 h-4"
                            />
                          </div>
                          <p className="text-xs text-slate-200 leading-normal mt-2 pr-4 font-bold">{ast.description}</p>
                          <span className="text-[10px] font-black text-slate-350 block mt-2 uppercase">
                            Min threshold: {fmtMoney(ast.minAmount)} clearance
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : fundingTab === "properties" ? (
                <div>
                  <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-2">
                    1. Select Direct Property Asset
                  </label>
                  <p className="text-xs text-white bg-white/10 px-3 py-1.5 rounded-none font-bold mb-3 flex items-center gap-1.5 border border-white/20">
                    <Zap size={12} className="text-amber-400" /> Sovereign Property Incentive: +{activeBoostRate.toFixed(1)}% instant leverage bonus!
                  </p>
                  
                  <div className="grid grid-cols-1 gap-3 max-h-[350px] overflow-y-auto pr-1">
                    {properties.filter(Boolean).map((prop) => {
                      if (!prop || !prop.id) return null;
                      const selected = selectedPropertyId === prop.id;
                      const images = getPropertyImages(prop);
                      const activeImgIdx = propertyPictureIndexes[prop.id] || 0;

                      const handlePrevImg = (e: React.MouseEvent) => {
                        e.stopPropagation();
                        setPropertyPictureIndexes(prev => ({
                          ...prev,
                          [prop.id]: activeImgIdx === 0 ? images.length - 1 : activeImgIdx - 1
                        }));
                      };

                      const handleNextImg = (e: React.MouseEvent) => {
                        e.stopPropagation();
                        setPropertyPictureIndexes(prev => ({
                          ...prev,
                          [prop.id]: activeImgIdx === images.length - 1 ? 0 : activeImgIdx + 1
                        }));
                      };

                      return (
                        <div
                          key={prop.id}
                          onClick={() => setSelectedPropertyId(prop.id)}
                          className={`p-4 rounded-none border-2 cursor-pointer transition-all flex gap-3.5 ${
                            selected 
                              ? "bg-black/40 border-white text-white" 
                              : "bg-black/10 border-white/25 hover:bg-black/25 text-white"
                          }`}
                        >
                          {/* Mini Image Carousel */}
                          <div className="relative w-24 h-24 rounded-none overflow-hidden shrink-0 bg-slate-800 border-2 border-white/20">
                            <img 
                              src={images[activeImgIdx]} 
                              className="w-full h-full object-cover select-none"
                              referrerPolicy="no-referrer"
                              alt=""
                            />
                            {images.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={handlePrevImg}
                                  className="absolute left-1 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 rounded-full p-1.5 text-white cursor-pointer z-10"
                                >
                                  <ChevronLeft size={10} />
                                </button>
                                <button
                                  type="button"
                                  onClick={handleNextImg}
                                  className="absolute right-1 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 rounded-full p-1.5 text-white cursor-pointer z-10"
                                >
                                  <ChevronRight size={10} />
                                </button>
                                <span className="absolute bottom-1 right-1.5 text-[9px] bg-black/85 text-white px-1.5 py-0.5 rounded-none">
                                  {activeImgIdx + 1}/{images.length}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Info Column */}
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex justify-between items-start gap-1">
                                <span className="text-xs font-black text-amber-400 uppercase truncate block shrink-0">
                                  {prop.roiPercentage}% APY Range
                                </span>
                                <span className="text-xs bg-white text-brand-red px-2 py-0.5 rounded-none font-black uppercase scale-95 origin-right">
                                  {prop.status}
                                </span>
                              </div>
                              <h5 className="text-sm font-black text-white uppercase truncate mt-1 block leading-tight">
                                {prop.name}
                              </h5>
                              <p className="text-xs text-slate-200 font-bold truncate flex items-center gap-0.5 mt-1 leading-snug">
                                {prop.location}
                              </p>
                            </div>
                            <div className="flex justify-between items-end mt-2">
                              <span className="text-xs text-slate-200">
                                Capital: <strong className="text-white">{fmtMoney(prop.price)}</strong>
                              </span>
                              <input 
                                type="radio" 
                                checked={selected} 
                                readOnly
                                className="cursor-pointer accent-white w-4 h-4"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-5 bg-black/30 rounded-none border-2 border-white/30 space-y-3.5">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1">
                      <Coins size={14} /> Bitcoin Secured Vault Route
                    </span>
                    <span className="text-xs bg-white text-brand-red px-2.5 py-1 font-black">
                      Spot: $68,500/BTC
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 font-bold leading-relaxed">
                    Sovereign appreciation is fully configured. Funding includes a <strong className="text-amber-400">+{activeBoostRate.toFixed(1)}% instant leverage booster</strong> credited on checkout.
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-xs text-slate-200">
                    <div className="bg-white/10 p-3 rounded-none border border-white/20">
                      <span>Daily Growth APY:</span>
                      <span className="block text-amber-400 font-black text-sm mt-1">+{activeBtcDailyRate.toFixed(2)}% Daily</span>
                    </div>
                    <div className="bg-white/10 p-3 rounded-none border border-white/20">
                      <span>Market Duration Days:</span>
                      <span className="block text-white font-black text-sm mt-1">{activeBtcDuration} Days</span>
                    </div>
                  </div>
                </div>
              )}
              
              {isManualFundingAsset() ? (
                <>
                  {/* Administrative manual funding details */}
                  <div className="p-5 rounded-none bg-black/40 border-2 border-dashed border-white/30 space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black uppercase tracking-wider text-white">
                        🏦 Sovereign Custody Account Details
                      </span>
                      <span className="text-xs bg-white text-brand-red px-2 py-0.5 font-black uppercase">
                        Manual Coordinates
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed font-bold">
                      This asset requires manual external funding. Send your payment to the designated address below, then specify your reference and attach a receipt:
                    </p>
                    
                    {fundingTab === "bitcoin" ? (
                      <div className="space-y-1.5">
                        <span className="text-xs uppercase font-black text-slate-300 block">Sovereign Bitcoin Custody Address</span>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            readOnly
                            value={investmentSettings?.bitcoinFundingAddress || "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"}
                            className="w-full p-3 bg-black/80 border border-white/20 text-xs font-mono text-amber-400 font-bold outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(investmentSettings?.bitcoinFundingAddress || "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh");
                              alert("Administrative Bitcoin Address copied!");
                            }}
                            className="px-4 bg-white text-brand-red hover:bg-slate-150 text-xs font-black rounded-none cursor-pointer transition-all"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <span className="text-xs uppercase font-black text-slate-300 block">Real Estate Wire / Routing Account</span>
                        <div className="flex gap-2 items-start">
                          <textarea
                            readOnly
                            rows={2}
                            value={investmentSettings?.realEstateFundingAccount || "Valora Sovereign Trust Group - JPMorgan Chase - A/C 983274291"}
                            className="w-full p-3 bg-black/80 border border-white/20 text-xs font-mono text-white font-bold outline-none resize-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(investmentSettings?.realEstateFundingAccount || "Valora Sovereign Trust Group - JPMorgan Chase - A/C 983274291");
                              alert("Administrative Wire Coordinates copied!");
                            }}
                            className="px-4 py-4 bg-white text-brand-red hover:bg-slate-150 text-xs font-black rounded-none cursor-pointer transition-all"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-1.5">
                      1. Specify Funding Amount (USD)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-300 font-mono">$</span>
                      <input
                        type="number"
                        placeholder="0.00"
                        required
                        value={investInputAmount}
                        onChange={(e) => setInvestInputAmount(e.target.value)}
                        className="w-full p-4 pl-9 rounded-none bg-black/40 text-white outline-none border-2 border-white/30 font-black text-sm focus:border-white transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-1.5">
                      2. Payment Reference / Wire Memo / Hash
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={fundingTab === "bitcoin" ? "Enter BTC transaction hash / TxID" : "Enter Wire Reference Code / Memo"}
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      className="w-full p-4 rounded-none bg-black/40 text-white outline-none border-2 border-white/30 text-sm font-bold focus:border-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-1.5">
                      3. Drag & Drop Receipt or Ledger Proof
                    </label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                          setReceiptFileName(e.dataTransfer.files[0].name);
                        }
                      }}
                      onClick={() => {
                        const fileInput = document.createElement("input");
                        fileInput.type = "file";
                        fileInput.accept = ".pdf,.jpg,.jpeg,.png";
                        fileInput.onchange = (e: any) => {
                          if (e.target.files && e.target.files[0]) {
                            setReceiptFileName(e.target.files[0].name);
                          }
                        };
                        fileInput.click();
                      }}
                      className={`p-5 rounded-none border-2 border-dashed text-center cursor-pointer transition-all ${
                        receiptFileName
                          ? "border-emerald-400 bg-emerald-500/15 text-white"
                          : dragOver
                            ? "border-white bg-white/20 text-white"
                            : "border-white/30 bg-black/20 text-slate-200 hover:border-white"
                      }`}
                    >
                      {receiptFileName ? (
                        <div className="flex flex-col items-center gap-1.5">
                          <span className="text-xs font-black uppercase text-emerald-400">File Attached Successfully</span>
                          <span className="text-xs text-slate-200 font-mono">📄 {receiptFileName}</span>
                          <span className="text-xs text-slate-300 underline mt-1 font-bold">Click to re-upload receipt</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1.5">
                          <span className="text-xs font-black uppercase text-white">Drag & Drop Receipt</span>
                          <span className="text-xs text-slate-300 font-bold">or click to browse from system</span>
                          <span className="text-[10px] text-slate-400 font-bold">Supports PDF, JPG, PNG up to 10MB</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-4 bg-white hover:bg-slate-100 text-brand-red text-xs tracking-widest font-black uppercase rounded-none transition-all cursor-pointer flex items-center justify-center gap-2 border-2 border-white shadow-lg"
                  >
                    Submit Manual Funding Proof <ArrowUpRight size={14} className="stroke-[3]" />
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label className="text-xs text-slate-100 font-black uppercase tracking-wider block mb-1.5">
                      {fundingTab === "portfolio" 
                        ? "2. Clear Investment Amount (Debit liquid checked route)" 
                        : fundingTab === "properties" 
                          ? "2. Clear Allocation Amount (Debit liquid checked route)" 
                          : "Clear Procurement Amount (Debit liquid checked route)"}
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-300 font-mono">$</span>
                      <input
                        type="number"
                        placeholder="0.00"
                        value={investInputAmount}
                        onChange={(e) => setInvestInputAmount(e.target.value)}
                        className="w-full p-4 pl-9 rounded-none bg-black/40 text-white outline-none border-2 border-white/30 font-black text-sm focus:border-white transition-all"
                      />
                    </div>
                    
                    {investInputAmount && !isNaN(parseFloat(investInputAmount)) && parseFloat(investInputAmount) > 0 && (
                      <div className="mt-3 p-3.5 rounded-none border-2 border-white bg-black/35 text-xs font-mono space-y-1.5 text-slate-200">
                        <div className="flex justify-between">
                          <span>Principal Amount:</span>
                          <span className="text-white font-black">{fmtMoney(parseFloat(investInputAmount))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>+{activeBoostRate.toFixed(1)}% Instant Booster:</span>
                          <span className="text-amber-400 font-black">+{fmtMoney((parseFloat(investInputAmount) * activeBoostRate) / 100)}</span>
                        </div>
                        <div className="flex justify-between border-t border-white/20 pt-1.5 font-black text-white">
                          <span>Total Account Growth:</span>
                          <span className="text-white text-sm font-black">{fmtMoney(parseFloat(investInputAmount) * (1 + activeBoostRate / 100))}</span>
                        </div>
                      </div>
                    )}
     
                    <div className="flex justify-between items-center mt-2 text-xs text-slate-200 font-bold">
                      <span>Available Checked Pool:</span>
                      <span className="font-black text-white">{fmtMoney(user.balance)} USD</span>
                    </div>
                  </div>
     
                  <button
                    type="submit"
                    className="w-full py-4 bg-white hover:bg-slate-100 text-brand-red text-xs tracking-widest font-black uppercase rounded-none transition-all cursor-pointer flex items-center justify-center gap-2 border-2 border-white shadow-lg"
                  >
                    Clear Capital Allocation <ArrowUpRight size={14} className="stroke-[3]" />
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* SECURE TRANSACTION PIN CHALLENGE OVERLAY MODAL */}
      {isPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md p-6 bg-black border-2 border-brand-red text-white rounded-none shadow-2xl relative">
            <button
              onClick={() => {
                setIsPinModalOpen(false);
                setPinActionCallback(null);
              }}
              className="absolute top-4 right-4 p-1.5 rounded-none hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>

            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-4 bg-brand-red/10 text-brand-red rounded-none border border-brand-red/30">
                <KeyRound size={32} className="stroke-[2.5]" />
              </div>

              <div>
                <h3 className="text-base font-black uppercase tracking-tight text-white">
                  Security PIN Required
                </h3>
                <p className="text-xs mt-2 text-slate-200 font-bold">
                  Enter your 4-digit security PIN to authorize the investment transaction of <span className="font-black text-white">{fmtMoney(pinModalAmount)}</span>.
                </p>
              </div>

              <div className="w-full space-y-4">
                <div className="relative">
                  <input
                    type={showPinValue ? "text" : "password"}
                    maxLength={4}
                    placeholder="••••"
                    value={enteredPin}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      setEnteredPin(val);
                      setPinError("");
                    }}
                    className={`w-full p-4 rounded-none text-center text-xl font-black tracking-[0.5em] font-mono outline-none border-2 ${
                      pinError 
                        ? "border-rose-600 bg-rose-900/20 text-rose-500" 
                        : "bg-black/50 border-white/30 text-white focus:border-brand-red"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPinValue(!showPinValue)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    title={showPinValue ? "Hide PIN" : "Show PIN"}
                  >
                    {showPinValue ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {pinError && (
                  <p className="text-xs font-black text-rose-500 bg-rose-950/40 border border-rose-600/50 p-3 rounded-none">
                    {pinError}
                  </p>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => {
                      setIsPinModalOpen(false);
                      setPinActionCallback(null);
                    }}
                    className="flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-none border-2 border-white/30 text-white hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (enteredPin.length < 4) {
                        setPinError("Please enter your complete 4-digit PIN.");
                        return;
                      }
                      if (enteredPin !== user.pin) {
                        setPinError("Security clearance error: Transaction PIN invalid.");
                        return;
                      }
                      setIsPinModalOpen(false);
                      if (pinActionCallback) {
                        pinActionCallback();
                      }
                      setPinActionCallback(null);
                    }}
                    className="flex-1 py-3 bg-brand-red hover:bg-red-650 text-white font-black text-xs uppercase tracking-wider rounded-none transition-all shadow-lg border-2 border-white"
                  >
                    Authorize
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
