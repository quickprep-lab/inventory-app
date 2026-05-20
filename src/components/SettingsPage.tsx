import React, { useState, useEffect } from 'react';
import { Card, Field, Inp, Sel, Btn, TR, TD, Tbl } from './ui';
import { saveData, SETTINGS_COL } from '../services/inventoryService';
import { Save, Server, Database, CheckCircle, Smartphone } from 'lucide-react';

export function SettingsPage({ state, isAdmin, notify }: any) {
  const { settings = [] } = state;
  const globalSettings = settings.find((s: any) => s.id === 'global') || {};

  const [form, setForm] = useState({
    companyName: 'My Store',
    phone: '',
    address: '',
    logoUrl: '',
    currency: 'BDT',
    currencyFormat: 'comma', // comma visually 1,000.50
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12h',
    language: 'English',
    timezone: 'Asia/Dhaka',
    themeMode: 'light',
    rowsPerPage: '25',
    dashboardLayout: 'standard',
  });

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (globalSettings.companyName) {
      setForm((prev) => ({ ...prev, ...globalSettings }));
    }
  }, [globalSettings]);

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveData(SETTINGS_COL, 'global', form);
      notify('success', 'Settings saved successfully');
    } catch (error) {
      notify('error', 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isAdmin) {
    return <div className="p-8 text-center text-slate-500">Access Denied. Admin only.</div>;
  }

  return (
    <div className="pb-10 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight m-0">Settings</h1>
          <p className="text-slate-500 text-sm font-medium mt-1">Manage global system configurations</p>
        </div>
        <div>
          <Btn onClick={handleSave} disabled={isSaving}>
            <Save size={16} /> {isSaving ? 'Saving...' : 'Save Changes'}
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* General Settings */}
          <Card className="p-6">
            <h2 className="text-lg font-black text-slate-800 mb-4 border-b border-slate-100 pb-2">১. জেনারেল সেটিংস (General Settings)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="কম্পানি/স্টোরের নাম (Company Name)">
                <Inp name="companyName" value={form.companyName} onChange={handleChange} placeholder="e.g. My Store" />
              </Field>
              <Field label="ফোন নম্বর (Phone Number)">
                <Inp name="phone" value={form.phone} onChange={handleChange} placeholder="e.g. +8801..." />
              </Field>
              <Field label="ঠিকানা (Address)" className="md:col-span-2">
                <Inp name="address" value={form.address} onChange={handleChange} placeholder="e.g. 123 Main Street" />
              </Field>
              <Field label="লোগো URL (Logo URL)" className="md:col-span-2">
                <Inp name="logoUrl" value={form.logoUrl} onChange={handleChange} placeholder="e.g. https://example.com/logo.png" />
              </Field>

              <Field label="কারেন্সি সিলেকশন (Currency)">
                <Sel name="currency" value={form.currency} onChange={handleChange}>
                  <option value="BDT">BDT (৳)</option>
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                </Sel>
              </Field>
              <Field label="কারেন্সি ফরম্যাট (Currency Format)">
                <Sel name="currencyFormat" value={form.currencyFormat} onChange={handleChange}>
                  <option value="comma">1,000.50 (with comma)</option>
                  <option value="nocomma">1000.50 (without comma)</option>
                </Sel>
              </Field>

              <Field label="তারিখ ফরম্যাট (Date Format)">
                <Sel name="dateFormat" value={form.dateFormat} onChange={handleChange}>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </Sel>
              </Field>
              <Field label="সময়ের ফরম্যাট (Time Format)">
                <Sel name="timeFormat" value={form.timeFormat} onChange={handleChange}>
                  <option value="12h">12 ঘন্টা (12 hours)</option>
                  <option value="24h">২৪ ঘন্টা (24 hours)</option>
                </Sel>
              </Field>

              <Field label="ভাষা (Language)">
                <Sel name="language" value={form.language} onChange={handleChange}>
                  <option value="English">English</option>
                  <option value="Bengali">বাংলা</option>
                  <option value="Hindi">हिंदी</option>
                </Sel>
              </Field>
              <Field label="টাইমজোন (Timezone)">
                <Sel name="timezone" value={form.timezone} onChange={handleChange}>
                  <option value="Asia/Dhaka">Asia/Dhaka</option>
                  <option value="Asia/Kolkata">Asia/Kolkata</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                </Sel>
              </Field>
            </div>
          </Card>

          {/* Theme & Display Settings */}
          <Card className="p-6">
            <h2 className="text-lg font-black text-slate-800 mb-4 border-b border-slate-100 pb-2">৮. থিম ও ডিসপ্লে সেটিংস (Theme & Display)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="থিম (Theme Mode)">
                <Sel name="themeMode" value={form.themeMode} onChange={handleChange}>
                  <option value="light">লাইট মোড (Light Mode)</option>
                  <option value="dark">ডার্ক মোড (Dark Mode)</option>
                  <option value="system">সিস্টেম ডিফল্ট (System Default)</option>
                </Sel>
              </Field>
              <Field label="টেবিলে রো সংখ্যা (Rows Per Page)">
                <Sel name="rowsPerPage" value={form.rowsPerPage} onChange={handleChange}>
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </Sel>
              </Field>
              <Field label="ডিফল্ট ড্যাশবোর্ড লেআউট (Dashboard Layout)" className="md:col-span-2">
                <Sel name="dashboardLayout" value={form.dashboardLayout} onChange={handleChange}>
                  <option value="standard">Standard (All Widgets)</option>
                  <option value="compact">Compact (Summary Only)</option>
                  <option value="analytics">Analytics First</option>
                </Sel>
              </Field>
            </div>
          </Card>

        </div>

        {/* Sidebar / Advanced */}
        <div className="space-y-6">
          {/* User & Permission Summary */}
          <Card className="p-6 bg-indigo-50 border-indigo-100">
            <h2 className="text-[14px] font-black text-indigo-900 mb-2 uppercase tracking-wide">৩. ইউজার ও পারমিশন (Users & Roles)</h2>
            <p className="text-sm font-medium text-indigo-700 mb-4 leading-relaxed">
              Use the Users module from the left navigation menu to manage roles (Admin, Manager, Staff, Viewer).
            </p>
            <div className="text-xs text-indigo-500 font-bold">
              • Admin: Full access <br/>
              • Manager: Manage products & sales <br/>
              • Staff: Point of sale, tracking <br/>
              • Viewer: Read-only access
            </div>
          </Card>

          {/* Advanced Settings */}
          <Card className="p-6">
            <h2 className="text-[14px] font-black text-slate-800 mb-4 border-b border-slate-100 pb-2 uppercase tracking-wide">৯. অ্যাডভান্সড সেটিংস (Advanced)</h2>
            
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <Database size={14} />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">Database Connection</div>
                  <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1"><CheckCircle size={10} /> Local Storage Connected</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Server size={14} />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">Storage Usage</div>
                  <div className="text-xs font-semibold text-slate-500">{(state.products.length + state.units.length + state.sales.length) * 1.5} KB Estimated</div>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                  <Smartphone size={14} />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">App Version</div>
                  <div className="text-xs font-semibold text-slate-500">v1.2.5 - Stable</div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
