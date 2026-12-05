"use client";

import { useRouter } from 'next/navigation';
import { MailCheck, KeyRound, FileText, ChevronRight, Building2, MessageSquare, MessageSquarePlus, HelpCircle, Lock, Radio, Settings } from 'lucide-react';
import { useBranch } from '../../context/BranchContext';

export default function AdminSettings() {
  const router = useRouter();
  const navigate = router.push;
  const { isSuperAdmin } = useBranch();

  return (
    <div className="flex flex-col gap-5 sm:gap-6 w-full pb-10">
      <section className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-sm border border-purple-100/90 flex flex-col w-full">
        <div className="flex items-center gap-3 border-b border-purple-100/80 pb-5 mb-6">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-purple-50 text-[#8b00cc] border border-purple-100/80 shadow-sm shrink-0">
            <Settings size={22} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 uppercase tracking-wide m-0 border-none">
              Admin Settings
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 font-medium m-0 mt-0.5">
              Manage store branches, dashboard aesthetics, customer inquiries, and security credentials
            </p>
          </div>
        </div>

        <ul className="flex flex-col gap-3.5 list-none m-0 p-0">
          
          <SettingsItem 
            icon={<Building2 className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />}
            label="Branch & Contact Settings"
            sublabel="Manage store contact email, phone, location address, and checkout GCash"
            onClick={() => navigate('/admin/branches')}
          />

          <SettingsItem 
            icon={<Radio className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />}
            label="Semaphore SMS Gateway"
            sublabel="Monitor Semaphore connection, check live SMS credits, and test DITO / Globe / Smart delivery"
            onClick={() => navigate('/admin/sms-gateway')}
          />
          
          <SettingsItem 
            icon={
              <div className="relative inline-block">
                <MessageSquarePlus className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />
              </div>
            }
            label="Customer Support Questions"
            sublabel={isSuperAdmin 
              ? "View, monitor, and answer customer support inquiries across all branches"
              : "View and respond to customer inquiries submitted to your assigned branch"
            }
            onClick={() => navigate('/admin/support')}
          />
          
          <SettingsItem 
            icon={
              <div className="relative inline-block">
                <MailCheck className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />
                <span className="absolute -bottom-0.5 -right-1 bg-[#6B21A8] text-white text-[0.6rem] font-bold border-2 border-white rounded-full w-3.5 h-3.5 sm:w-4 sm:h-4 flex items-center justify-center">
                  !
                </span>
              </div>
            }
            label="Customer Feedback"
            sublabel="Review reviews, ratings, and customer comments"
            onClick={() => navigate('/admin/feedback')}
          />

          <SettingsItem 
            icon={
              <div className="relative inline-block">
                <MessageSquare className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />
                <span className="absolute -bottom-0.5 -right-1 bg-[#6B21A8] text-white text-[0.6rem] font-bold border-2 border-white rounded-full w-3.5 h-3.5 sm:w-4 sm:h-4 flex items-center justify-center">
                  !
                </span>
              </div>
            }
            label="Repair Feedback"
            sublabel="View customer feedback, ratings, and comments about completed repairs"
            onClick={() => navigate('/admin/repair-feedback')}
          />

          <SettingsItem 
            icon={<KeyRound className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7 -rotate-45" />}
            label="Change Password"
            sublabel="Update your admin account login credentials"
            onClick={() => navigate('/admin/change-password')}
          />

          <SettingsItem 
            icon={<FileText className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />}
            label="Terms & Privacy"
            badge={!isSuperAdmin ? "View Only" : undefined}
            sublabel={isSuperAdmin 
              ? "Manage and edit store policies, terms & conditions, and privacy guidelines"
              : "View store policies, warranty terms, and privacy guidelines"
            }
            onClick={() => navigate('/admin/terms')}
          />

          <SettingsItem 
            icon={<HelpCircle className="text-[#BF00FF] w-6 h-6 sm:w-7 sm:h-7" />}
            label="Frequently Asked Questions"
            badge={!isSuperAdmin ? "View Only" : undefined}
            sublabel={isSuperAdmin 
              ? "Manage frequently asked questions and answers displayed to customers"
              : "View published frequently asked questions and answers"
            }
            onClick={() => navigate('/admin/faqs')}
          />

        </ul>
      </section>
    </div>
  );
}

function SettingsItem({ 
  icon, 
  label, 
  sublabel, 
  badge, 
  onClick 
}: { 
  icon: React.ReactNode; 
  label: string; 
  sublabel?: string; 
  badge?: string; 
  onClick: () => void;
}) {
  return (
    <li 
      onClick={onClick}
      className="flex items-center p-4 sm:p-5 rounded-2xl border border-purple-100/90 hover:border-purple-300 hover:shadow-md transition-all group bg-white cursor-pointer w-full text-left"
    >
      <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-100/80 flex justify-center items-center mr-4 sm:mr-5 shrink-0 group-hover:bg-gradient-to-r group-hover:from-[#8b00cc] group-hover:to-[#bd00ff] transition-all shadow-xs [&>svg]:text-[#8b00cc] group-hover:[&>svg]:text-white [&>svg]:w-[22px] [&>svg]:h-[22px] [&>svg]:transition-colors">
        {icon}
      </div>
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-sm sm:text-base font-bold text-gray-900 group-hover:text-[#8b00cc] transition-colors leading-snug truncate">
            {label}
          </span>
          {badge && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-[#8b00cc] font-extrabold text-[10px] sm:text-[11px] rounded-full border border-purple-200 shrink-0 whitespace-nowrap shadow-2xs">
              <Lock size={10} className="text-[#8b00cc]" />
              {badge}
            </span>
          )}
        </div>
        {sublabel && (
          <span className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5 line-clamp-2 leading-relaxed">
            {sublabel}
          </span>
        )}
      </div>
      <ChevronRight size={20} className="text-gray-400 group-hover:text-[#8b00cc] group-hover:translate-x-1 transition-all shrink-0 ml-2" />
    </li>
  );
}
