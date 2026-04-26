/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Hotel, LogOut, Shield, User } from 'lucide-react';
import { cn } from './lib/utils';
import { UserRole } from './types';
import GuestPortal from './components/GuestPortal';
import HotelPortal from './components/HotelPortal';
import ResponderPortal from './components/ResponderPortal';
import WorkflowOverview from './components/WorkflowOverview';
import { FirebaseProvider, useFirebase } from './components/FirebaseProvider';

export default function App() {
  return (
    <FirebaseProvider>
      <AppContent />
    </FirebaseProvider>
  );
}

function AppContent() {
  const { user, loading, setDemoUser } = useFirebase();
  const [demoRole, setDemoRole] = useState<UserRole | null>(null);
  const [showWorkflow, setShowWorkflow] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080b12]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="h-10 w-10 rounded-full border-2 border-cyan-400 border-t-transparent"
        />
      </div>
    );
  }

  const activeRole = demoRole || user?.role || null;

  const handleRoleSelect = (selectedRole: UserRole) => {
    setDemoUser(selectedRole);
    setDemoRole(selectedRole);
  };

  const handleBack = () => {
    setDemoRole(null);
    setDemoUser(null);
  };

  if (showWorkflow) {
    return <WorkflowOverview onBack={() => setShowWorkflow(false)} />;
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#13243d_0%,#080b12_45%,#080b12_100%)] text-slate-100">
      <AnimatePresence mode="wait">
        {!activeRole ? (
          <motion.div
            key="role-selector"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex min-h-screen flex-col items-center justify-center gap-12 px-6 py-12"
          >
            <div className="max-w-3xl text-center">
              <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-cyan-300">Three-way emergency coordination</span>
              <h1 className="mt-4 text-5xl font-bold tracking-tight text-white md:text-6xl">CrisisLink</h1>
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 md:text-base">
                One live picture for the guest who raised the alert, the hotel command team managing the building, and the responder racing to the scene.
              </p>
            </div>

            <div className="grid w-full max-w-5xl gap-4 md:grid-cols-3">
              <RoleCard
                title="Guest Portal"
                description="QR check-in, one-tap alerting, live responder tracking, and direct incident chat."
                accent="guest"
                icon={<User className="h-6 w-6" />}
                onClick={() => handleRoleSelect('guest')}
              />
              <RoleCard
                title="Hotel HQ"
                description="Command dashboard with active alerts, floor map, broadcast control, and safety counts."
                accent="hotel"
                icon={<Hotel className="h-6 w-6" />}
                onClick={() => handleRoleSelect('staff')}
              />
              <RoleCard
                title="Responder App"
                description="Dispatch scoring, live route navigation, floor-plan unlock, and closure workflow."
                accent="responder"
                icon={<Shield className="h-6 w-6" />}
                onClick={() => handleRoleSelect('responder')}
              />
            </div>

            <button
              onClick={() => setShowWorkflow(true)}
              className="group w-full max-w-5xl rounded-[26px] border border-cyan-500/25 bg-cyan-500/10 p-6 text-left transition-all hover:border-cyan-400/55"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">Workflow blueprint</div>
                  <h2 className="mt-2 text-xl font-bold text-white">Interactive flow, event bus, safety loop, and system design</h2>
                </div>
                <ChevronRight className="h-6 w-6 text-cyan-300 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </motion.div>
        ) : (
          <motion.div key="portal-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen">
            {activeRole === 'guest' && <GuestPortal onBack={handleBack} />}
            {activeRole === 'staff' && <HotelPortal onBack={handleBack} />}
            {activeRole === 'responder' && <ResponderPortal onBack={handleBack} />}
          </motion.div>
        )}
      </AnimatePresence>

      {activeRole && (
        <div className="fixed bottom-4 right-4 z-50">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/90 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-300 transition-colors hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Switch portal
          </button>
        </div>
      )}
    </div>
  );
}

function RoleCard({
  title,
  description,
  icon,
  onClick,
  accent,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick: () => void;
  accent: 'guest' | 'hotel' | 'responder';
}) {
  const accents = {
    guest: 'border-sky-500/25 hover:border-sky-400/50 hover:bg-sky-500/10 text-sky-300',
    hotel: 'border-violet-500/25 hover:border-violet-400/50 hover:bg-violet-500/10 text-violet-300',
    responder: 'border-orange-500/25 hover:border-orange-400/50 hover:bg-orange-500/10 text-orange-300',
  };

  return (
    <button
      onClick={onClick}
      className={cn('group rounded-[26px] border bg-slate-900/85 p-7 text-left shadow-[0_20px_80px_rgba(0,0,0,0.25)] transition-all', accents[accent])}
    >
      <div className="rounded-[20px] bg-black/20 p-3">
        {icon}
      </div>
      <h3 className="mt-6 text-2xl font-bold tracking-tight text-white">{title}</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">{description}</p>
      <div className="mt-6 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500 group-hover:text-slate-200">
        Enter portal
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
}
