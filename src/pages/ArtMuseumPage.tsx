/**
 * Art Museum Mobile App - Figma Design Implementation
 *
 * NCO Dashboard integration with AI-powered features:
 * - AI Art Recommendations
 * - Smart Exhibition Search
 * - Visit Planning Assistant
 * - Artist/Artwork Analysis
 *
 * Design Specs:
 * - Mobile viewport: 375x667 (iPhone 8)
 * - Primary accent: Coral/Red (#E74C3C)
 * - Classic art imagery theme
 */

import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Menu, X, Calendar, MapPin, Clock, Ticket,
  ChevronRight, User, Heart, ShoppingBag, Users, Sparkles,
  MessageCircle, Bot, ArrowLeft, Eye, Palette, Image as ImageIcon
} from 'lucide-react';

// ============================================
// Types
// ============================================
type MuseumPage = 'login' | 'home' | 'menu' | 'exhibition' | 'ai-assistant';

interface Exhibition {
  id: string;
  title: string;
  subtitle: string;
  dateRange: string;
  image: string;
  description: string;
}

interface MenuItem {
  icon: React.ReactNode;
  label: string;
  description?: string;
  onClick?: () => void;
}

// ============================================
// Design Constants (Figma Specs)
// ============================================
const COLORS = {
  primary: '#E74C3C',      // Coral/Red from Figma
  primaryDark: '#C0392B',
  background: '#0A0A0A',
  surface: '#1A1A1A',
  text: '#FFFFFF',
  textMuted: '#A0A0A0',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

// Classic art background images - updated with working URLs
const ART_BACKGROUNDS = {
  login: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/The_Night_Watch_-_HD.jpg/1280px-The_Night_Watch_-_HD.jpg',
  exhibition: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg/800px-Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg',
  masters: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg/1280px-Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg',
};

// Sample exhibition data
const EXHIBITIONS: Exhibition[] = [
  {
    id: '1',
    title: 'MASTERS OLD AND NEW',
    subtitle: 'A Journey Through Art History',
    dateRange: 'APRIL 15 - SEPTEMBER 30',
    image: ART_BACKGROUNDS.masters,
    description: 'Experience masterpieces from the Renaissance to Contemporary art.'
  },
  {
    id: '2',
    title: 'IMPRESSIONIST DREAMS',
    subtitle: 'Light, Color, and Emotion',
    dateRange: 'OCTOBER 1 - DECEMBER 31',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/Camille_Pissarro_-_Boulevard_Montmartre_-_Eremitage.jpg/1280px-Camille_Pissarro_-_Boulevard_Montmartre_-_Eremitage.jpg',
    description: 'Discover the revolutionary movement that changed art forever.'
  }
];

// ============================================
// Components
// ============================================

// Status Bar (Mobile)
const StatusBar: React.FC<{ light?: boolean }> = ({ light }) => (
  <div className={`flex justify-between items-center px-4 py-2 ${light ? 'text-white' : 'text-gray-800'}`}>
    <span className="text-sm font-medium">9:41</span>
    <div className="flex items-center gap-1">
      <div className="w-4 h-2 border border-current rounded-sm">
        <div className="w-2/3 h-full bg-current rounded-sm" />
      </div>
    </div>
  </div>
);

// Museum Logo
const MuseumLogo: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'lg' }) => (
  <div className={`text-center ${size === 'lg' ? 'space-y-2' : 'space-y-1'}`}>
    <h1 className={`font-serif tracking-widest text-white ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>
      YOUR
    </h1>
    <h1 className={`font-serif tracking-widest text-white ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>
      ART
    </h1>
    <h1 className={`font-serif tracking-widest text-white ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>
      MUSEUM
    </h1>
  </div>
);

// Input Field
const ArtInput: React.FC<{
  type?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  icon?: React.ReactNode;
}> = ({ type = 'text', placeholder, value, onChange, icon }) => (
  <div className="relative">
    {icon && (
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
        {icon}
      </div>
    )}
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg
                  text-white placeholder-white/50 focus:outline-none focus:border-white/40
                  backdrop-blur-sm transition-colors ${icon ? 'pl-12' : ''}`}
    />
  </div>
);

// Primary Button (Coral/Red)
const ArtButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  fullWidth?: boolean;
  variant?: 'primary' | 'outline';
  icon?: React.ReactNode;
}> = ({ children, onClick, fullWidth, variant = 'primary', icon }) => (
  <motion.button
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    className={`
      ${fullWidth ? 'w-full' : 'px-8'}
      py-3 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2
      ${variant === 'primary'
        ? 'bg-[#E74C3C] hover:bg-[#C0392B] text-white'
        : 'border-2 border-white text-white hover:bg-white/10'}
    `}
  >
    {children}
    {icon}
  </motion.button>
);

// Menu Item
const MenuItemCard: React.FC<MenuItem & { delay?: number }> = ({
  icon, label, description, onClick, delay = 0
}) => (
  <motion.button
    initial={{ opacity: 0, x: -20 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay, duration: 0.3 }}
    onClick={onClick}
    className="w-full flex items-center gap-4 p-4 hover:bg-white/10 rounded-xl transition-colors text-left"
  >
    <div className="p-3 bg-white/10 rounded-xl">
      {icon}
    </div>
    <div className="flex-1">
      <span className="text-white font-medium text-lg">{label}</span>
      {description && (
        <p className="text-white/60 text-sm mt-1">{description}</p>
      )}
    </div>
    <ChevronRight className="w-5 h-5 text-white/60" />
  </motion.button>
);

// Exhibition Card
const ExhibitionCard: React.FC<{
  exhibition: Exhibition;
  onClick: () => void;
}> = ({ exhibition, onClick }) => (
  <motion.div
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    className="relative h-64 rounded-2xl overflow-hidden cursor-pointer group"
  >
    <img
      src={exhibition.image}
      alt={exhibition.title}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
    <div className="absolute bottom-0 left-0 right-0 p-6">
      <p className="text-[#E74C3C] text-sm font-medium mb-2">{exhibition.dateRange}</p>
      <h3 className="text-white text-2xl font-bold mb-1">{exhibition.title}</h3>
      <p className="text-white/70 text-sm">{exhibition.subtitle}</p>
    </div>
  </motion.div>
);

// ============================================
// Page Components
// ============================================

// Login Page
const LoginPage: React.FC<{
  onLogin: () => void;
}> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    // In production, validate credentials
    onLogin();
  };

  return (
    <div className="relative min-h-screen bg-black">
      {/* Background Art */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${ART_BACKGROUNDS.login})` }}
      />
      <div className="absolute inset-0 bg-black/50" />

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        <StatusBar light />

        {/* Logo Section */}
        <div className="flex-1 flex flex-col items-center justify-center px-8">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <MuseumLogo />
          </motion.div>
        </div>

        {/* Login Form */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="px-8 pb-12 space-y-4"
        >
          <ArtInput
            type="email"
            placeholder="Email address"
            value={email}
            onChange={setEmail}
          />
          <ArtInput
            type="password"
            placeholder="Password"
            value={password}
            onChange={setPassword}
          />
          <ArtButton fullWidth onClick={handleLogin}>
            Log In
          </ArtButton>

          <p className="text-center text-white/60 text-sm">
            Don't have an account?{' '}
            <button className="text-[#E74C3C] hover:underline">Sign up</button>
          </p>
        </motion.div>
      </div>
    </div>
  );
};

// Home Page
const HomePage: React.FC<{
  onMenuOpen: () => void;
  onExhibitionClick: (exhibition: Exhibition) => void;
  onAIAssistant: () => void;
}> = ({ onMenuOpen, onExhibitionClick, onAIAssistant }) => {
  const featuredExhibition = EXHIBITIONS[0];

  return (
    <div className="min-h-screen bg-white">
      {/* Status Bar */}
      <div className="bg-white">
        <StatusBar />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <MuseumLogo size="sm" />
        <button
          onClick={onMenuOpen}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Menu className="w-6 h-6 text-gray-800" />
        </button>
      </div>

      {/* Featured Exhibition */}
      <div className="px-4 pb-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative h-[400px] rounded-2xl overflow-hidden"
        >
          <img
            src={featuredExhibition.image}
            alt={featuredExhibition.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

          <div className="absolute bottom-0 left-0 right-0 p-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <p className="text-[#E74C3C] text-sm font-medium mb-2">
                {featuredExhibition.dateRange}
              </p>
              <h2 className="text-white text-3xl font-bold mb-1">
                {featuredExhibition.title}
              </h2>
              <p className="text-white/80 mb-4">
                {featuredExhibition.subtitle}
              </p>

              <ArtButton onClick={() => onExhibitionClick(featuredExhibition)}>
                Plan Your Visit
                <ChevronRight className="w-5 h-5" />
              </ArtButton>
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 pb-6">
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: <Ticket className="w-5 h-5" />, label: 'Tickets' },
            { icon: <Calendar className="w-5 h-5" />, label: 'Events' },
            { icon: <MapPin className="w-5 h-5" />, label: 'Map' },
          ].map((action, index) => (
            <motion.button
              key={action.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.1 }}
              className="flex flex-col items-center gap-2 p-4 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              <div className="text-[#E74C3C]">{action.icon}</div>
              <span className="text-sm font-medium text-gray-700">{action.label}</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Upcoming Exhibitions */}
      <div className="px-4 pb-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Upcoming</h3>
        {EXHIBITIONS.slice(1).map((exhibition) => (
          <ExhibitionCard
            key={exhibition.id}
            exhibition={exhibition}
            onClick={() => onExhibitionClick(exhibition)}
          />
        ))}
      </div>

      {/* AI Assistant FAB */}
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.5, type: 'spring' }}
        onClick={onAIAssistant}
        className="fixed bottom-6 right-6 w-14 h-14 bg-[#E74C3C] rounded-full shadow-lg
                   flex items-center justify-center hover:bg-[#C0392B] transition-colors"
      >
        <Bot className="w-6 h-6 text-white" />
      </motion.button>
    </div>
  );
};

// Menu Page
const MenuPage: React.FC<{
  onClose: () => void;
  onNavigate: (page: MuseumPage) => void;
}> = ({ onClose, onNavigate }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const menuItems: MenuItem[] = [
    {
      icon: <Eye className="w-6 h-6 text-white" />,
      label: 'Exhibitions & Events',
      description: 'Current and upcoming shows',
      onClick: () => onNavigate('exhibition')
    },
    {
      icon: <Palette className="w-6 h-6 text-white" />,
      label: 'Artists & Artworks',
      description: 'Explore our collection'
    },
    {
      icon: <ImageIcon className="w-6 h-6 text-white" />,
      label: 'Collections',
      description: 'Browse by theme'
    },
    {
      icon: <MapPin className="w-6 h-6 text-white" />,
      label: 'Plan Your Visit',
      description: 'Hours, tickets, directions'
    },
    {
      icon: <Users className="w-6 h-6 text-white" />,
      label: 'Become a Member',
      description: 'Join our community'
    },
    {
      icon: <ShoppingBag className="w-6 h-6 text-white" />,
      label: 'Shop',
      description: 'Museum store'
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen"
      style={{ backgroundColor: COLORS.primary }}
    >
      {/* Status Bar */}
      <StatusBar light />

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-white text-xl font-semibold">Menu</h2>
        <button
          onClick={onClose}
          className="p-2 hover:bg-white/10 rounded-lg transition-colors"
        >
          <X className="w-6 h-6 text-white" />
        </button>
      </div>

      {/* Search */}
      <div className="px-4 mb-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" />
          <input
            type="text"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl
                       text-white placeholder-white/50 focus:outline-none focus:border-white/40"
          />
        </div>
      </div>

      {/* Menu Items */}
      <div className="px-4 space-y-2">
        {menuItems.map((item, index) => (
          <MenuItemCard
            key={item.label}
            {...item}
            delay={index * 0.1}
          />
        ))}
      </div>

      {/* NCO AI Integration Badge */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="fixed bottom-6 left-4 right-4"
      >
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-medium text-sm">AI-Powered Experience</p>
              <p className="text-white/60 text-xs">Powered by NCO AI</p>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

// AI Assistant Page
const AIAssistantPage: React.FC<{
  onBack: () => void;
}> = ({ onBack }) => {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([
    {
      role: 'ai',
      content: 'Welcome to the Art Museum AI Assistant! I can help you with:\n\n• Finding exhibitions\n• Artist information\n• Planning your visit\n• Art recommendations\n\nHow can I help you today?'
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    if (!message.trim() || isLoading) return;

    const userMessage = message.trim();
    setMessage('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      // NCO AI Integration - Send to backend
      const response = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          context: 'art_museum_assistant',
          provider: 'gemini' // Use Gemini for art-related queries
        })
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(prev => [...prev, {
          role: 'ai',
          content: data.response || 'I can help you explore our museum. What would you like to know?'
        }]);
      } else {
        // Fallback response
        setMessages(prev => [...prev, {
          role: 'ai',
          content: `I'd be happy to help you with "${userMessage}". Our museum has wonderful exhibitions including "Masters Old and New" running until September 30. Would you like more details?`
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'ai',
        content: 'I apologize for the inconvenience. Our AI service is currently experiencing issues. Please try again or visit our help desk.'
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#E74C3C] text-white">
        <StatusBar light />
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={onBack} className="p-2 hover:bg-white/10 rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold">Art Museum AI</h2>
              <p className="text-xs text-white/80">Powered by NCO</p>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {messages.map((msg, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] p-4 rounded-2xl whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[#E74C3C] text-white rounded-br-md'
                  : 'bg-white text-gray-800 shadow-sm rounded-bl-md'
              }`}
            >
              {msg.content}
            </div>
          </motion.div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white p-4 rounded-2xl rounded-bl-md shadow-sm">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-white border-t">
        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Ask about exhibitions, artists..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            className="flex-1 px-4 py-3 bg-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E74C3C]/50"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim() || isLoading}
            className="px-4 py-3 bg-[#E74C3C] text-white rounded-xl hover:bg-[#C0392B]
                       transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Main App Component
// ============================================
const ArtMuseumPage: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<MuseumPage>('login');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedExhibition, setSelectedExhibition] = useState<Exhibition | null>(null);

  const handleLogin = useCallback(() => {
    setCurrentPage('home');
  }, []);

  const handleExhibitionClick = useCallback((exhibition: Exhibition) => {
    setSelectedExhibition(exhibition);
    setCurrentPage('exhibition');
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case 'login':
        return <LoginPage onLogin={handleLogin} />;

      case 'home':
        return (
          <>
            <HomePage
              onMenuOpen={() => setIsMenuOpen(true)}
              onExhibitionClick={handleExhibitionClick}
              onAIAssistant={() => setCurrentPage('ai-assistant')}
            />
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'tween', duration: 0.3 }}
                  className="fixed inset-0 z-50"
                >
                  <MenuPage
                    onClose={() => setIsMenuOpen(false)}
                    onNavigate={(page) => {
                      setIsMenuOpen(false);
                      setCurrentPage(page);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        );

      case 'ai-assistant':
        return <AIAssistantPage onBack={() => setCurrentPage('home')} />;

      default:
        return <LoginPage onLogin={handleLogin} />;
    }
  };

  return (
    <div className="min-h-screen bg-black">
      {/* Mobile Container (375x667 viewport simulation) */}
      <div className="max-w-[375px] mx-auto min-h-screen shadow-2xl">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default ArtMuseumPage;
