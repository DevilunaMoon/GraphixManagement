import { useState } from 'react';
import { format, parse } from 'date-fns';
import ReactDatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Calendar as CalendarIcon, X } from 'lucide-react';

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  clearable?: boolean;
}

export default function DatePicker({ 
  value, 
  onChange, 
  className = '', 
  placeholder = 'Select date',
  clearable = false 
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  let selectedDate: Date | null = null;
  if (value) {
    const parsed = parse(value, 'yyyy-MM-dd', new Date());
    if (!isNaN(parsed.getTime())) {
      selectedDate = parsed;
    }
  }

  const handleSelect = (date: Date | null) => {
    if (date) {
      onChange(format(date, 'yyyy-MM-dd'));
    } else {
      onChange('');
    }
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  return (
    <>
      <div 
        onClick={() => setIsOpen(true)}
        className={`flex items-center justify-between cursor-pointer select-none transition-all ${className}`}
      >
        <span className={`truncate mr-2 ${selectedDate ? 'text-gray-900 font-semibold' : 'text-gray-400'}`}>
          {selectedDate ? format(selectedDate, 'MMM d, yyyy') : placeholder}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {clearable && value && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear date"
              className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors bg-transparent border-none cursor-pointer flex items-center justify-center"
            >
              <X size={14} />
            </button>
          )}
          <CalendarIcon size={18} className="text-gray-500 shrink-0" />
        </div>
      </div>

      {isOpen && (
        <div 
          className="fixed inset-0 z-[250] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200 p-3 overscroll-contain"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(false);
          }}
        >
          <div 
            className="bg-white rounded-3xl shadow-2xl border border-purple-100 p-4 sm:p-5 relative animate-in zoom-in-95 duration-200 flex flex-col items-center max-w-[94vw] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute top-3.5 right-3.5 p-2 bg-purple-50 hover:bg-purple-100 rounded-full text-purple-700 transition-colors z-10 border-none cursor-pointer"
              aria-label="Close calendar"
            >
              <X size={16} />
            </button>
            
            <div className="mb-3 pr-10 w-full flex items-center gap-2.5 text-left pb-2.5 border-b border-purple-100">
              <div className="w-8 h-8 rounded-xl bg-purple-100 text-[#8b00cc] flex items-center justify-center shrink-0">
                <CalendarIcon size={16} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-gray-900 m-0 leading-tight">Select Date</h3>
                <p className="text-[11px] text-gray-500 font-medium m-0">
                  {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : 'Choose a date to filter'}
                </p>
              </div>
            </div>

            <style dangerouslySetInnerHTML={{__html: `
              .react-datepicker { border: none !important; font-family: 'Inter', sans-serif !important; }
              .react-datepicker__header { background-color: transparent !important; border-bottom: none !important; padding-top: 0 !important; }
              .react-datepicker__day--selected, .react-datepicker__day--keyboard-selected { background: linear-gradient(135deg, #8b00cc, #bd00ff) !important; color: white !important; border-radius: 10px !important; font-weight: 800 !important; box-shadow: 0 2px 8px rgba(139, 0, 204, 0.25); }
              .react-datepicker__day--today:not(.react-datepicker__day--selected) { border: 1.5px solid #bd00ff !important; color: #8b00cc !important; font-weight: 800 !important; border-radius: 10px !important; }
              .react-datepicker__day:hover:not(.react-datepicker__day--selected) { background-color: #f3e8ff !important; color: #6b21a8 !important; border-radius: 10px !important; }
              .react-datepicker__day { border-radius: 10px !important; margin: 0.18rem !important; width: 2.35rem !important; line-height: 2.35rem !important; font-size: 0.8rem !important; font-weight: 600 !important; color: #374151 !important; }
              .react-datepicker__day--outside-month { color: #cbd5e1 !important; font-weight: 500 !important; }
              .react-datepicker__day-name { margin: 0.18rem !important; width: 2.35rem !important; font-weight: 800 !important; font-size: 0.72rem !important; color: #7e22ce !important; text-transform: uppercase; }
              .react-datepicker__current-month { display: none; }
              .react-datepicker__month-dropdown-container, .react-datepicker__year-dropdown-container { margin: 0 4px !important; }
              .react-datepicker__month-select, .react-datepicker__year-select { 
                padding: 5px 10px; 
                border-radius: 10px; 
                border: 1.5px solid #e9d5ff; 
                background: #faf5ff; 
                font-weight: 700; 
                font-size: 0.8rem;
                color: #581c87; 
                outline: none; 
                cursor: pointer;
                transition: all 0.2s;
              }
              .react-datepicker__month-select:focus, .react-datepicker__year-select:focus { border-color: #8b00cc; background: white; }
              .react-datepicker__navigation { top: 10px !important; }
              .react-datepicker__navigation-icon::before { border-color: #7e22ce !important; }
              .react-datepicker__header__dropdown { margin-bottom: 10px; }
            `}} />
            
            <ReactDatePicker
              selected={selectedDate}
              onChange={handleSelect}
              inline
              showMonthDropdown
              showYearDropdown
              dropdownMode="select"
              minDate={new Date(1950, 0, 1)}
              maxDate={new Date(2030, 11, 31)}
            />

            <div className="w-full flex items-center justify-between gap-2 pt-3 mt-2 border-t border-purple-100">
              <button
                type="button"
                onClick={() => handleSelect(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-gray-600 hover:text-rose-600 hover:bg-rose-50 bg-transparent border border-gray-200 transition-colors cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleSelect(new Date())}
                className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#8b00cc] to-[#bd00ff] hover:brightness-105 border-none shadow-xs transition-all cursor-pointer"
              >
                Today
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
