import { useState, useEffect } from 'react';

export function Countdown({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(targetDate).getTime() - new Date().getTime();
      
      if (difference > 0) {
        setTimeLeft({
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60)
        });
      } else {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [targetDate]);

  return (
    <div className="flex gap-2 text-center">
      <div className="flex flex-col items-center bg-card border rounded-lg p-3 w-16 shadow-sm">
        <span className="text-2xl font-bold font-mono text-primary">{timeLeft.hours.toString().padStart(2, '0')}</span>
        <span className="text-[10px] uppercase text-muted-foreground font-semibold mt-1">Hrs</span>
      </div>
      <div className="text-2xl font-bold text-muted-foreground self-start mt-2">:</div>
      <div className="flex flex-col items-center bg-card border rounded-lg p-3 w-16 shadow-sm">
        <span className="text-2xl font-bold font-mono text-primary">{timeLeft.minutes.toString().padStart(2, '0')}</span>
        <span className="text-[10px] uppercase text-muted-foreground font-semibold mt-1">Min</span>
      </div>
      <div className="text-2xl font-bold text-muted-foreground self-start mt-2">:</div>
      <div className="flex flex-col items-center bg-card border rounded-lg p-3 w-16 shadow-sm">
        <span className="text-2xl font-bold font-mono text-primary">{timeLeft.seconds.toString().padStart(2, '0')}</span>
        <span className="text-[10px] uppercase text-muted-foreground font-semibold mt-1">Sec</span>
      </div>
    </div>
  );
}
