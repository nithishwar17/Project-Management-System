import React, { useState } from 'react';
import Sidebar from './Sidebar';
import TopNav from './TopNav';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  projectEmoji?: string;
  projectColor?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ 
  children, 
  title, 
  projectEmoji, 
  projectColor 
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-bg text-primary flex">
      {/* Navigation Drawer */}
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      {/* Main Container */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        <TopNav
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          title={title}
          projectEmoji={projectEmoji}
          projectColor={projectColor}
        />
        
        <main className="flex-1 p-6 pb-16 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
};
export default AppShell;
