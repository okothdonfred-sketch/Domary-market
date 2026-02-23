import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Globe, 
  Code, 
  Smartphone, 
  Layout, 
  ChevronRight, 
  Sparkles, 
  ArrowLeft,
  MessageSquare,
  Send,
  Loader2,
  ExternalLink,
  Plus,
  Tag,
  DollarSign,
  User,
  Briefcase
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { generateServiceSummary, answerMarketplaceQuestion } from './services/geminiService';
import { cn } from './lib/utils';

// Types
interface Category {
  id: number;
  name: string;
}

interface Listing {
  id: number;
  title: string;
  description: string;
  link: string;
  price: string;
  category_id: number;
  author: string;
  tags: string;
  category_name?: string;
}

export default function App() {
  const [view, setView] = useState<'home' | 'listings' | 'details' | 'post' | 'success' | 'cancel'>('home');
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [searchResults, setSearchResults] = useState<Listing[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'ai', text: string }[]>([]);
  const [isAnswering, setIsAnswering] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderInfo, setOrderInfo] = useState<any>(null);

  // Form State
  const [newListing, setNewListing] = useState({
    title: '',
    description: '',
    link: '',
    price: '',
    category_id: 1,
    author: '',
    tags: ''
  });

  useEffect(() => {
    fetch('/api/categories')
      .then(res => res.json())
      .then(setCategories);

    // Check for Stripe redirect params
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const status = params.get('status');

    if (status === 'success' && sessionId) {
      setView('success');
      fetch(`/api/order-status/${sessionId}`)
        .then(res => res.json())
        .then(setOrderInfo);
    } else if (status === 'cancel') {
      setView('cancel');
    }
  }, []);

  const handleCatSelect = (cat: Category) => {
    setSelectedCat(cat);
    fetch(`/api/listings/${cat.id}`)
      .then(res => res.json())
      .then(data => {
        setListings(data);
        setView('listings');
      });
  };

  const handleListingSelect = (listing: Listing) => {
    setSelectedListing(listing);
    setView('details');
    setAiSummary(null);
    setChatHistory([]);
  };

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    if (q.length > 2) {
      fetch(`/api/search?q=${q}`)
        .then(res => res.json())
        .then(setSearchResults);
    } else {
      setSearchResults([]);
    }
  };

  const handleGenerateSummary = async () => {
    if (!selectedListing) return;
    setIsGenerating(true);
    const summary = await generateServiceSummary(selectedListing.title, selectedListing.description);
    setAiSummary(summary || "Failed to generate summary.");
    setIsGenerating(false);
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !selectedListing) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    
    setIsAnswering(true);
    const aiMsg = await answerMarketplaceQuestion(userMsg, `${selectedListing.title}: ${selectedListing.description}`);
    setChatHistory(prev => [...prev, { role: 'ai', text: aiMsg || "I'm sorry, I couldn't answer that." }]);
    setIsAnswering(false);
  };

  const handlePostListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const response = await fetch('/api/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newListing)
    });
    if (response.ok) {
      setView('home');
      setNewListing({
        title: '',
        description: '',
        link: '',
        price: '',
        category_id: 1,
        author: '',
        tags: ''
      });
    }
  };

  const handleBuyNow = async () => {
    if (!selectedListing) return;
    setIsCheckingOut(true);
    try {
      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: selectedListing.id })
      });
      const session = await response.json();
      if (session.url) {
        window.location.href = session.url;
      } else {
        alert("Failed to initiate checkout. Please check if Stripe is configured.");
      }
    } catch (error) {
      console.error("Checkout error:", error);
      alert("An error occurred during checkout.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  const goBack = () => {
    if (view === 'details') setView('listings');
    else if (view === 'listings') setView('home');
    else if (view === 'post') setView('home');
    else if (view === 'success' || view === 'cancel') {
      window.history.replaceState({}, '', '/');
      setView('home');
    }
  };

  const getIcon = (name: string) => {
    switch (name) {
      case 'Websites': return <Globe size={24} />;
      case 'Mobile Apps': return <Smartphone size={24} />;
      case 'SaaS': return <Layout size={24} />;
      case 'Freelance Services': return <Briefcase size={24} />;
      case 'API/Backend': return <Code size={24} />;
      default: return <Tag size={24} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 glass px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('home')}>
          <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand-500/20">
            <Sparkles size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-900">DOMARY Market</h1>
        </div>
        
        <div className="relative max-w-md w-full hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text"
            placeholder="Search apps, services, or tech..."
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-full focus:ring-2 focus:ring-brand-500 transition-all"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50">
              {searchResults.map(listing => (
                <div 
                  key={listing.id}
                  className="p-3 hover:bg-slate-50 cursor-pointer border-bottom border-slate-50 flex flex-col"
                  onClick={() => handleListingSelect(listing)}
                >
                  <span className="font-medium text-slate-900">{listing.title}</span>
                  <span className="text-xs text-slate-500">{listing.category_name} • {listing.price}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setView('post')}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-full font-bold hover:bg-brand-700 transition-all shadow-lg shadow-brand-500/10"
          >
            <Plus size={18} /> Post Listing
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-6">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <section className="text-center py-12 space-y-4">
                <h2 className="text-5xl font-serif font-bold text-slate-900">The Tech & Freelance Hub</h2>
                <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                  Discover and buy high-quality apps, websites, and digital services from top creators.
                </p>
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {categories.map(cat => (
                  <motion.div
                    key={cat.id}
                    whileHover={{ y: -5 }}
                    className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all cursor-pointer group"
                    onClick={() => handleCatSelect(cat)}
                  >
                    <div className="w-12 h-12 bg-brand-50 rounded-2xl flex items-center justify-center text-brand-600 mb-4 group-hover:bg-brand-600 group-hover:text-white transition-colors">
                      {getIcon(cat.name)}
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-1">{cat.name}</h3>
                    <div className="flex items-center text-brand-600 font-medium">
                      Explore Listings <ChevronRight size={16} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'listings' && (
            <motion.div 
              key="listings"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <button onClick={goBack} className="flex items-center gap-2 text-slate-500 hover:text-brand-600 transition-colors">
                <ArrowLeft size={20} /> Back to Categories
              </button>
              <h2 className="text-3xl font-bold text-slate-900">{selectedCat?.name}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {listings.map(listing => (
                  <div 
                    key={listing.id}
                    className="p-6 bg-white rounded-3xl border border-slate-100 hover:border-brand-200 hover:shadow-xl transition-all cursor-pointer flex flex-col group"
                    onClick={() => handleListingSelect(listing)}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-3 bg-slate-50 rounded-xl text-slate-400 group-hover:bg-brand-50 group-hover:text-brand-600 transition-colors">
                        {getIcon(selectedCat?.name || '')}
                      </div>
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold">
                        {listing.price}
                      </span>
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 mb-2">{listing.title}</h4>
                    <p className="text-slate-500 text-sm line-clamp-2 mb-4 flex-1">{listing.description}</p>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <User size={14} /> {listing.author}
                      </div>
                      <div className="text-brand-600 font-bold text-sm flex items-center gap-1">
                        View Details <ChevronRight size={14} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'details' && selectedListing && (
            <motion.div 
              key="details"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              {/* Left Column: Listing Info */}
              <div className="lg:col-span-2 flex flex-col gap-6">
                <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                  <div className="flex items-center justify-between mb-8">
                    <button onClick={goBack} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                      <ArrowLeft size={20} />
                    </button>
                    <div className="flex items-center gap-3">
                      <span className="px-4 py-1 bg-emerald-100 text-emerald-700 rounded-full text-sm font-bold">
                        {selectedListing.price}
                      </span>
                      <span className="px-4 py-1 bg-brand-50 text-brand-700 rounded-full text-sm font-bold">
                        {selectedCat?.name}
                      </span>
                    </div>
                  </div>
                  
                  <h2 className="text-4xl font-bold text-slate-900 mb-4">{selectedListing.title}</h2>
                  <div className="flex items-center gap-4 text-slate-500 mb-8">
                    <div className="flex items-center gap-1">
                      <User size={18} /> {selectedListing.author}
                    </div>
                    <div className="flex items-center gap-1">
                      <Tag size={18} /> {selectedListing.tags}
                    </div>
                  </div>

                  <div className="prose prose-slate max-w-none mb-8">
                    <h4 className="text-slate-900 font-bold">Description</h4>
                    <p className="text-slate-600 leading-relaxed">{selectedListing.description}</p>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={handleBuyNow}
                      disabled={isCheckingOut}
                      className="flex-1 py-4 bg-brand-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-brand-700 transition-all shadow-lg shadow-brand-500/20 disabled:opacity-50"
                    >
                      {isCheckingOut ? <Loader2 className="animate-spin" /> : <DollarSign size={20} />}
                      {isCheckingOut ? "Processing..." : `Buy Now for ${selectedListing.price}`}
                    </button>
                    {!aiSummary && (
                      <button 
                        onClick={handleGenerateSummary}
                        disabled={isGenerating}
                        className="px-6 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all flex items-center gap-2"
                      >
                        {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles size={20} />}
                        AI Insights
                      </button>
                    )}
                  </div>

                  {aiSummary && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-8 p-6 bg-brand-50 rounded-3xl border border-brand-100"
                    >
                      <div className="flex items-center gap-2 text-brand-600 font-bold mb-4">
                        <Sparkles size={18} /> AI Analysis
                      </div>
                      <div className="markdown-body">
                        <ReactMarkdown>{aiSummary}</ReactMarkdown>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>

              {/* Right Column: AI Assistant Chat */}
              <div className="bg-slate-900 rounded-3xl flex flex-col h-[600px] lg:h-auto shadow-2xl">
                <div className="p-4 border-b border-white/10 flex items-center gap-3">
                  <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white">
                    <MessageSquare size={16} />
                  </div>
                  <div>
                    <h4 className="text-white font-bold text-sm">Market Assistant</h4>
                    <p className="text-white/40 text-[10px] uppercase tracking-widest">Ask about this listing</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                  {chatHistory.length === 0 && (
                    <div className="text-center py-12 px-6">
                      <Sparkles className="mx-auto text-white/10 mb-4" size={48} />
                      <p className="text-white/60 text-sm">I can help you evaluate this service. Ask me anything!</p>
                    </div>
                  )}
                  {chatHistory.map((msg, i) => (
                    <div key={i} className={cn(
                      "max-w-[85%] p-3 rounded-2xl text-sm",
                      msg.role === 'user' 
                        ? "bg-brand-600 text-white ml-auto rounded-tr-none" 
                        : "bg-white/10 text-white mr-auto rounded-tl-none"
                    )}>
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                  ))}
                  {isAnswering && (
                    <div className="bg-white/10 text-white mr-auto p-3 rounded-2xl rounded-tl-none max-w-[85%]">
                      <Loader2 className="animate-spin" size={16} />
                    </div>
                  )}
                </div>

                <div className="p-4 bg-white/5 border-t border-white/10">
                  <div className="relative">
                    <input 
                      type="text"
                      placeholder="Type your question..."
                      className="w-full bg-white/10 border-none rounded-2xl py-3 pl-4 pr-12 text-white text-sm focus:ring-2 focus:ring-brand-500 transition-all"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    />
                    <button 
                      onClick={handleSendMessage}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-all"
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'success' && (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-xl mx-auto text-center py-20 space-y-6"
            >
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-8">
                <Sparkles size={40} />
              </div>
              <h2 className="text-4xl font-bold text-slate-900">Payment Successful!</h2>
              <p className="text-slate-600 text-lg">
                Thank you for your purchase. You now have access to <strong>{orderInfo?.listing_title}</strong>.
              </p>
              {orderInfo?.listing_link && (
                <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-xl space-y-4">
                  <p className="text-sm text-slate-500 uppercase tracking-widest font-bold">Your Access Link</p>
                  <a 
                    href={orderInfo.listing_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-4 bg-brand-50 text-brand-700 rounded-2xl font-mono text-sm break-all hover:bg-brand-100 transition-colors"
                  >
                    {orderInfo.listing_link}
                  </a>
                  <p className="text-xs text-slate-400 italic">Save this link for your records.</p>
                </div>
              )}
              <button 
                onClick={goBack}
                className="px-8 py-3 bg-slate-900 text-white rounded-full font-bold hover:bg-slate-800 transition-all"
              >
                Return to Marketplace
              </button>
            </motion.div>
          )}

          {view === 'cancel' && (
            <motion.div 
              key="cancel"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-xl mx-auto text-center py-20 space-y-6"
            >
              <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-8">
                <Plus className="rotate-45" size={40} />
              </div>
              <h2 className="text-4xl font-bold text-slate-900">Payment Cancelled</h2>
              <p className="text-slate-600 text-lg">
                Your payment was not completed. No charges were made.
              </p>
              <button 
                onClick={goBack}
                className="px-8 py-3 bg-slate-900 text-white rounded-full font-bold hover:bg-slate-800 transition-all"
              >
                Back to Marketplace
              </button>
            </motion.div>
          )}

          {view === 'post' && (
            <motion.div 
              key="post"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto"
            >
              <button onClick={goBack} className="flex items-center gap-2 text-slate-500 hover:text-brand-600 transition-colors mb-6">
                <ArrowLeft size={20} /> Cancel
              </button>
              <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl">
                <h2 className="text-3xl font-bold text-slate-900 mb-6">Post Your Tech Listing</h2>
                <form onSubmit={handlePostListing} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Title</label>
                    <input 
                      required
                      type="text"
                      placeholder="e.g. Modern SaaS Template"
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                      value={newListing.title}
                      onChange={(e) => setNewListing({...newListing, title: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Category</label>
                      <select 
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                        value={newListing.category_id}
                        onChange={(e) => setNewListing({...newListing, category_id: parseInt(e.target.value)})}
                      >
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Price</label>
                      <input 
                        required
                        type="text"
                        placeholder="e.g. $49 or $20/hr"
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                        value={newListing.price}
                        onChange={(e) => setNewListing({...newListing, price: e.target.value})}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Link</label>
                    <input 
                      required
                      type="url"
                      placeholder="https://..."
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                      value={newListing.link}
                      onChange={(e) => setNewListing({...newListing, link: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Description</label>
                    <textarea 
                      required
                      rows={4}
                      placeholder="Describe your app or service..."
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                      value={newListing.description}
                      onChange={(e) => setNewListing({...newListing, description: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Author Name</label>
                      <input 
                        required
                        type="text"
                        placeholder="Your Name"
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                        value={newListing.author}
                        onChange={(e) => setNewListing({...newListing, author: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Tags (comma separated)</label>
                      <input 
                        type="text"
                        placeholder="react, mobile, design"
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 transition-all"
                        value={newListing.tags}
                        onChange={(e) => setNewListing({...newListing, tags: e.target.value})}
                      />
                    </div>
                  </div>
                  <button 
                    type="submit"
                    className="w-full py-4 bg-brand-600 text-white rounded-2xl font-bold hover:bg-brand-700 transition-all shadow-lg shadow-brand-500/20"
                  >
                    Publish Listing
                  </button>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-slate-100 text-center">
        <p className="text-slate-400 text-sm">© 2024 DOMARY Market - The Tech & Freelance Hub</p>
      </footer>
    </div>
  );
}
