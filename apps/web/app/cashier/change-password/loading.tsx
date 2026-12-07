import { FadeArc } from '../../../components/ui/FadeArc';

export default function Loading() {
  return (
    <div className="flex-1 flex flex-col justify-center items-center py-20 font-['Inter']">
      <FadeArc className="w-12 h-12 text-[#8b00cc] mb-4" />
      <span className="text-gray-400 font-semibold text-sm animate-pulse">Loading security settings...</span>
    </div>
  );
}
