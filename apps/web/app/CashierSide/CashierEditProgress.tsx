"use client";

import { useState, useEffect } from 'react';
import { ChevronLeft, Upload } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import MaterialBreakdownEditor, { MaterialItem, PaymentDetails } from '../../components/Repair/MaterialBreakdownEditor';

import { Suspense } from 'react';
import { FadeArc } from '../../components/ui/FadeArc';
import CustomDropdown, { DropdownOption } from '../../components/ui/CustomDropdown';

function CashierEditProgressContent() {
  const router = useRouter();
  const navigate = router.push;
  const searchParams = useSearchParams();
  const id = searchParams.get('id');

  const [deviceData, setDeviceData] = useState<any>(null);
  const [progress, setProgress] = useState('Accepted');
  const [initialProgress, setInitialProgress] = useState('Accepted');
  const [cause, setCause] = useState('');
  const [technician, setTechnician] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [downpayment, setDownpayment] = useState('');
  const [repairHistory, setRepairHistory] = useState('');
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'GCash' | 'Split'>('Cash');
  const [cashAmount, setCashAmount] = useState<string>('');
  const [gcashAmount, setGcashAmount] = useState<string>('');
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const progressLevels = ['Accepted', 'Diagnostic', 'Repairing', 'Completed'];
  const initialProgressIndex = progressLevels.indexOf(initialProgress);

  useEffect(() => {
    if (id) {
      setIsLoading(true);
      fetch(`/api/monitoring/${id}`)
        .then(res => res.json())
        .then(data => {
          if (data && !data.error) {
            setDeviceData(data);
            setProgress(data.progress || 'Accepted');
            setInitialProgress(data.progress || 'Accepted');
            setCause(data.cause || '');
            setTechnician(data.technician || '');
            setRepairCost(data.repairCost || '');
            let rawHistory = data.repairHistory || '';
            let cleanNotes = rawHistory;
            if (rawHistory.trim().startsWith('{')) {
              try {
                const parsed = JSON.parse(rawHistory);
                cleanNotes = parsed.notes || parsed.problemDescription || '';
              } catch (e) {
                console.error("Failed to parse repair history JSON:", e);
              }
            }
            setRepairHistory(cleanNotes);

            let items: MaterialItem[] = [];
            let method: 'Cash' | 'GCash' | 'Split' = 'Cash';
            let cash = '';
            let gcash = '';
            if (data.materials) {
              try {
                const parsed = JSON.parse(data.materials);
                if (Array.isArray(parsed)) {
                  items = parsed;
                } else if (parsed && typeof parsed === 'object') {
                  items = parsed.items || [];
                  if (parsed.paymentMethod) method = parsed.paymentMethod;
                  if (parsed.cashAmount !== undefined) cash = String(parsed.cashAmount);
                  if (parsed.gcashAmount !== undefined) gcash = String(parsed.gcashAmount);
                }
              } catch (e) {
                console.error("Failed to parse materials:", e);
              }
            }
            if (!cash && !gcash && data.downpayment) {
              if (method === 'GCash') gcash = data.downpayment;
              else cash = data.downpayment;
            }
            setMaterials(items);
            setPaymentMethod(method);
            setCashAmount(cash);
            setGcashAmount(gcash);
          }
        })
        .catch(console.error)
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, [id]);

  const getProgressColor = () => {
    const prog = (progress || '').toLowerCase();
    switch (prog) {
      case 'completed':
      case '100%': 
        return '[&_span.truncate]:!text-green-600';
      case 'repairing':
      case '75%': 
      case '50%': 
        return '[&_span.truncate]:!text-yellow-500';
      case 'diagnostic':
      case 'diagnosis':
      case '25%':
      case '0%': 
        return '[&_span.truncate]:!text-blue-500';
      case 'accepted':
        return '[&_span.truncate]:!text-purple-600';
      case 'cancelled':
      case 'rejected':
        return '[&_span.truncate]:!text-red-500';
      default: 
        return '[&_span.truncate]:!text-black';
    }
  };

  const progressOptions: DropdownOption[] = [
    { value: 'Accepted', label: 'Accepted', dotColor: 'bg-purple-600', disabled: progressLevels.indexOf('Accepted') < initialProgressIndex },
    { value: 'Diagnostic', label: 'Diagnostic', dotColor: 'bg-blue-500', disabled: progressLevels.indexOf('Diagnostic') < initialProgressIndex },
    { value: 'Repairing', label: 'Repairing', dotColor: 'bg-yellow-500', disabled: progressLevels.indexOf('Repairing') < initialProgressIndex },
    { value: 'Completed', label: 'Completed', dotColor: 'bg-green-600', disabled: progressLevels.indexOf('Completed') < initialProgressIndex },
    { value: 'Cancelled', label: 'Cancelled', dotColor: 'bg-red-500' },
  ];
  if (progress && !progressOptions.some(opt => opt.value === progress)) {
    progressOptions.push({ value: progress, label: progress });
  }

  const handleSave = async () => {
    if (!id) return;
    setIsSaving(true);
    try {
      let finalRepairHistory = repairHistory;
      if (deviceData?.repairHistory && deviceData.repairHistory.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(deviceData.repairHistory);
          parsed.notes = repairHistory;
          finalRepairHistory = JSON.stringify(parsed);
        } catch (e) {}
      }

      const res = await fetch(`/api/monitoring/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          progress,
          cause,
          technician,
          repairCost,
          downpayment,
          repairHistory: finalRepairHistory,
          materials: JSON.stringify({
            items: materials,
            paymentMethod,
            cashAmount: parseFloat(cashAmount) || 0,
            gcashAmount: parseFloat(gcashAmount) || 0,
            totalPaid: paymentDetails?.totalPaid ?? (parseFloat(downpayment) || 0),
            change: paymentDetails?.change ?? 0,
            balanceDue: paymentDetails?.balanceDue ?? 0,
            isFullyPaid: paymentDetails?.isFullyPaid ?? false
          })
        })
      });

      if (res.ok) {
        navigate('/cashier/monitoring');
      } else {
        alert('Failed to update progress.');
      }
    } catch (error) {
      console.error('Error saving progress:', error);
      alert('An external error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <main className="flex-1 p-6 md:p-10 font-['Inter'] flex justify-center items-center h-screen">
        <FadeArc className="w-12 h-12 text-[#8b00cc]" />
      </main>
    );
  }

  if (!deviceData && !isLoading) {
    return (
      <main className="flex-1 p-6 md:p-10 font-['Inter'] flex flex-col justify-center items-center h-screen gap-4">
        <h2 className="text-xl font-bold">Device Data Not Found</h2>
        <button onClick={() => navigate('/cashier/monitoring')} className="px-6 py-2 bg-[#bd00ff] text-white rounded-lg">Return to Monitoring</button>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col p-5 md:p-8 gap-8 border-2 border-[#bd00ff] mx-3 my-3 rounded-xl bg-white overflow-hidden font-['Inter'] overflow-y-auto w-auto">
        
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-gray-100 pb-4">
          <button onClick={() => navigate('/cashier/monitoring')} className="text-black hover:text-[#bd00ff] transition-colors bg-transparent border-none cursor-pointer">
            <ChevronLeft size={32} />
          </button>
          <h2 className="text-2xl font-bold text-black border-none">Edit Device Progress</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
          
          {/* Internal Image Display */}
          <div className="flex flex-col items-center gap-4 mt-2">
            <div className="w-[180px] h-[180px] rounded-2xl border-2 border-[#bd00ff] bg-white flex justify-center items-center overflow-hidden p-2">
              {deviceData.image ? (
                <img src={deviceData.image} alt={deviceData.deviceName} className="w-full h-full object-contain" />
              ) : (
                <span className="text-gray-400 font-bold">No Image</span>
              )}
            </div>
          </div>

          {/* Dynamic Form Fields */}
          <div className="flex flex-col gap-5">
            
            <div className="flex flex-col gap-2">
              <label className="font-semibold text-lg text-black">Device Name</label>
              <input type="text" value={deviceData.deviceName} readOnly className="h-12 border-2 border-gray-200 bg-gray-50 rounded-xl px-4 text-gray-500 outline-none cursor-not-allowed" />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-semibold text-lg text-black">Progress</label>
              <CustomDropdown
                value={progress}
                onChange={(val) => setProgress(val)}
                options={progressOptions}
                className="w-full"
                buttonClassName={`!w-full !h-12 !border-2 !border-gray-300 hover:!border-[#bd00ff] !rounded-xl !px-4 !text-base !bg-white shadow-none [&_span.truncate]:!font-semibold ${getProgressColor()}`}
                menuClassName="w-full !max-w-none"
                usePortal
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-semibold text-lg text-black">Cause of the problem</label>
              <input 
                type="text" 
                value={cause}
                onChange={(e) => setCause(e.target.value)}
                placeholder="e.g. Broken LCD" 
                className="h-12 border-2 border-gray-300 rounded-xl px-4 text-black outline-none focus:border-[#bd00ff] transition-colors" 
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-semibold text-lg text-black">Repair History</label>
              <input 
                type="text" 
                value={repairHistory}
                onChange={(e) => setRepairHistory(e.target.value)}
                placeholder="Where was this first repaired from? (e.g. First time repaired / Original Shop)" 
                className="h-12 border-2 border-gray-300 rounded-xl px-4 text-black outline-none focus:border-[#bd00ff] transition-colors" 
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-semibold text-lg text-black">Technician</label>
              <input 
                type="text" 
                value={technician}
                onChange={(e) => setTechnician(e.target.value)}
                placeholder="Technician Name" 
                className="h-12 border-2 border-gray-300 rounded-xl px-4 text-black outline-none focus:border-[#bd00ff] transition-colors" 
              />
            </div>

            {/* Itemized Materials Breakdown */}
            <div className="pt-2 border-t border-gray-200">
              <MaterialBreakdownEditor
                items={materials}
                onItemsChange={setMaterials}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                cashAmount={cashAmount}
                onCashAmountChange={setCashAmount}
                gcashAmount={gcashAmount}
                onGcashAmountChange={setGcashAmount}
                onPaymentDetailsChange={setPaymentDetails}
                downpayment={downpayment}
                onDownpaymentChange={setDownpayment}
                onTotalCostCalculated={(total) => setRepairCost(total.toString())}
                deviceName={deviceData?.deviceName || 'Device'}
                customerName={deviceData?.ownerName || 'Customer'}
                branch={deviceData?.branch}
              />
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-center md:justify-end mt-4">
           <button 
             onClick={handleSave}
             disabled={isSaving}
             className="w-full md:w-auto px-8 py-3 bg-[#bd00ff] text-white font-bold rounded-xl hover:bg-[#9c00d6] transition-colors text-lg disabled:opacity-50"
           >
             {isSaving ? "Saving..." : "Save and Send Notifications"}
           </button>
        </div>

    </main>
  );
}

export default function CashierEditProgress() {
  return (
    <Suspense fallback={<div className="flex-1 flex justify-center items-center h-screen"><FadeArc className="w-12 h-12 text-[#8b00cc]" /></div>}>
      <CashierEditProgressContent />
    </Suspense>
  );
}
