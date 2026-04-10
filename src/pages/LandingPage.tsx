import { ArrowRight, Badge, BarChart3, Bot, Brain, CheckCircle2, ChevronDown, Clock, GitBranch, Grid, Heading, MessageSquare, Navigation, Network, Orbit, Play, Rocket, Scroll, Section, Settings, Shield, Sparkles, Star, Users, Workflow, Zap } from 'lucide-react';

import React, { useEffect, useState } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { useNavigation } from '../context/NavigationContext';
import { Link } from '../components/common/Link';


// AI Provider logos/icons (9 providers - synced with ALL_AI_PROVIDERS)
const AIProviders = [
  { name: 'Claude', color: '#9E7FFF', icon: '🧠' },
  { name: 'Gemini', color: '#4285F4', icon: '✨' },
  { name: 'Codex', color: '#10B981', icon: '💻' },
  { name: 'Ollama', color: '#FF6B6B', icon: '🦙' },
  { name: 'Copilot', color: '#38BDF8', icon: '🚀' },
  { name: 'Cursor', color: '#F472B6', icon: '⚡' },
  { name: 'Aider', color: '#14B8A6', icon: '🔧' },
  { name: 'OpenCode', color: '#06B6D4', icon: '🚀' },
];

// Floating particles component
const FloatingParticles: React.FC = () => {
  const particles = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 1,
    duration: Math.random() * 20 + 10,
    delay: Math.random() * 5,
  }));

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((particle) => (
        <motion.div
          key={particle.id}
          className="absolute rounded-full bg-primary/20"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: particle.size,
            height: particle.size,
          }}
          animate={{
            y: [-20, 20, -20],
            x: [-10, 10, -10],
            opacity: [0.2, 0.5, 0.2],
          }}
          transition={{
            duration: particle.duration,
            delay: particle.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
};

// Neural network animation
const NeuralNetworkBg: React.FC = () => {
  const nodes = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
  }));

  return (
    <svg className="absolute inset-0 w-full h-full opacity-20">
      <defs>
        <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9E7FFF" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      {nodes.map((node, i) =>
        nodes.slice(i + 1).map((target, j) => {
          const distance = Math.sqrt(
            Math.pow(node.x - target.x, 2) + Math.pow(node.y - target.y, 2)
          );
          if (distance < 30) {
            return (
              <motion.line
                key={`${i}-${j}`}
                x1={`${node.x}%`}
                y1={`${node.y}%`}
                x2={`${target.x}%`}
                y2={`${target.y}%`}
                stroke="url(#lineGradient)"
                strokeWidth="1"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 2, delay: Math.random() * 2 }}
              />
            );
          }
          return null;
        })
      )}
      {nodes.map((node) => (
        <motion.circle
          key={node.id}
          cx={`${node.x}%`}
          cy={`${node.y}%`}
          r="3"
          fill="#9E7FFF"
          initial={{ scale: 0 }}
          animate={{ scale: [1, 1.5, 1] }}
          transition={{ duration: 3, repeat: Infinity, delay: Math.random() * 2 }}
        />
      ))}
    </svg>
  );
};

// Feature card with glassmorphism
interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  gradient: string;
  delay?: number;
}

const FeatureCard: React.FC<FeatureCardProps> = ({
  icon,
  title,
  description,
  gradient,
  delay = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.6, delay }}
      whileHover={{ y: -12, scale: 1.02 }}
      className="group relative"
    >
      {/* Glow effect */}
      <div
        className={`absolute -inset-1 bg-gradient-to-r ${gradient} rounded-3xl blur-xl opacity-0 group-hover:opacity-40 transition-opacity duration-500`}
      />

      <div className="relative bg-card/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 h-full overflow-hidden">
        {/* Decorative corner accent */}
        <div
          className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl ${gradient} opacity-10 rounded-bl-full`}
        />

        <div className="relative z-10">
          <motion.div
            whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
            transition={{ duration: 0.5 }}
            className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${gradient} text-white mb-6 shadow-lg`}
          >
            {icon}
          </motion.div>

          <h3 className="text-2xl font-bold text-foreground mb-4 group-hover:text-primary transition-colors duration-300">
            {title}
          </h3>

          <p className="text-muted-foreground leading-relaxed text-lg">{description}</p>
        </div>
      </div>
    </motion.div>
  );
};

// Stats counter
interface StatProps {
  value: number;
  suffix: string;
  label: string;
  delay?: number;
}

const StatCounter: React.FC<StatProps> = ({ value, suffix, label, delay = 0 }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      const duration = 2000;
      const steps = 60;
      const increment = value / steps;
      let current = 0;

      const counter = setInterval(() => {
        current += increment;
        if (current >= value) {
          setCount(value);
          clearInterval(counter);
        } else {
          setCount(Math.floor(current));
        }
      }, duration / steps);

      return () => clearInterval(counter);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: delay / 1000 }}
      className="text-center"
    >
      <div className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent mb-2">
        {count}
        {suffix}
      </div>
      <div className="text-muted-foreground text-lg">{label}</div>
    </motion.div>
  );
};

// AI Provider orbit animation
const AIProviderOrbit: React.FC = () => {
  return (
    <div className="relative w-[500px] h-[500px] mx-auto">
      {/* Center brain */}
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center shadow-2xl shadow-primary/50 z-10"
        animate={{
          boxShadow: [
            '0 0 40px rgba(158,127,255,0.5)',
            '0 0 80px rgba(158,127,255,0.8)',
            '0 0 40px rgba(158,127,255,0.5)',
          ],
        }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        <Brain className="w-12 h-12 text-white" />
      </motion.div>

      {/* Orbiting providers */}
      {AIProviders.map((provider, index) => {
        const angle = (index / AIProviders.length) * 360;
        const radius = 180;

        return (
          <motion.div
            key={provider.name}
            className="absolute top-1/2 left-1/2 w-16 h-16"
            style={{
              marginLeft: -32,
              marginTop: -32,
            }}
            animate={{
              x: [
                Math.cos((angle * Math.PI) / 180) * radius,
                Math.cos(((angle + 360) * Math.PI) / 180) * radius,
              ],
              y: [
                Math.sin((angle * Math.PI) / 180) * radius,
                Math.sin(((angle + 360) * Math.PI) / 180) * radius,
              ],
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <motion.div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl shadow-lg border border-white/20"
              style={{ backgroundColor: `${provider.color}20` }}
              whileHover={{ scale: 1.2 }}
              animate={{
                boxShadow: [
                  `0 0 20px ${provider.color}40`,
                  `0 0 40px ${provider.color}60`,
                  `0 0 20px ${provider.color}40`,
                ],
              }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <span>{provider.icon}</span>
            </motion.div>
          </motion.div>
        );
      })}

      {/* Orbit rings */}
      <div className="absolute inset-0 rounded-full border border-primary/20" />
      <motion.div
        className="absolute inset-8 rounded-full border border-primary/30"
        animate={{ rotate: 360 }}
        transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="absolute inset-16 rounded-full border border-primary/20"
        animate={{ rotate: -360 }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  );
};

// Main Landing Page
const LandingPage: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const { navigate } = useNavigation();
  const heroOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.2], [1, 0.95]);

  const handleGetStarted = () => {
    navigate('/discussion-lobby');
  };

  const handleWatchDemo = () => {
    navigate('/chat');
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden" role="document">
      {/* Dynamic background */}
      <div className="fixed inset-0 -z-10">
        {/* Base gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-background" />

        {/* Animated gradient orbs */}
        <motion.div
          className="absolute top-0 left-0 w-[800px] h-[800px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(158,127,255,0.15) 0%, transparent 70%)',
          }}
          animate={{
            x: [-200, 200, -200],
            y: [-100, 100, -100],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute bottom-0 right-0 w-[600px] h-[600px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.15) 0%, transparent 70%)',
          }}
          animate={{
            x: [200, -200, 200],
            y: [100, -100, 100],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/2 left-1/2 w-[500px] h-[500px] rounded-full -translate-x-1/2 -translate-y-1/2"
          style={{
            background:
              'radial-gradient(circle, rgba(244,114,182,0.1) 0%, transparent 70%)',
          }}
          animate={{
            scale: [1, 1.2, 1],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Neural network background */}
        <NeuralNetworkBg />

        {/* Floating particles */}
        <FloatingParticles />

        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
            backgroundSize: '100px 100px',
          }}
        />
      </div>

      {/* Navigation */}
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="fixed top-0 left-0 right-0 z-50"
        role="banner"
      >
        <nav role="navigation" aria-label="Main navigation">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div className="backdrop-blur-xl bg-card/60 rounded-2xl border border-white/10 px-6 py-3 flex items-center justify-between shadow-lg">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <span className="font-bold text-xl text-foreground">NCO</span>
            </div>

            {/* Nav links */}
            <div className="hidden md:flex items-center gap-8">
              <a
                href="#features"
                className="text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-md"
              >
                Features
              </a>
              <a
                href="#providers"
                className="text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-md"
              >
                AI Providers
              </a>
              <a
                href="#stats"
                className="text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-md"
              >
                Stats
              </a>
            </div>

            {/* CTA */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleGetStarted}
              className="px-6 py-2.5 bg-gradient-to-r from-primary to-secondary text-white rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-primary/30 transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Get Started
            </motion.button>
          </div>
        </div>
        </nav>
      </motion.header>

      {/* Main Content */}
      <main role="main" aria-label="Main content">
      {/* Hero Section */}
      <motion.section
        style={{ opacity: heroOpacity, scale: heroScale }}
        className="relative min-h-screen flex items-center justify-center px-6 pt-32 pb-20"
      >
        <div className="max-w-7xl mx-auto w-full">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left content */}
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            >
              {/* Badge */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full text-primary mb-8"
              >
                <Sparkles className="w-4 h-4" />
                <span className="text-sm font-medium">Neural CLI Orchestrator v2.0</span>
              </motion.div>

              {/* Heading */}
              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.8 }}
                className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight mb-6"
              >
                <span className="text-foreground">Orchestrate</span>
                <br />
                <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                  AI Power
                </span>
              </motion.h1>

              {/* Description */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.8 }}
                className="text-xl text-muted-foreground mb-10 leading-relaxed max-w-xl"
              >
                Seamlessly coordinate multiple AI providers with intelligent routing,
                real-time collaboration, and effortless workflow automation.
              </motion.p>

              {/* CTA Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.8 }}
                className="flex flex-col sm:flex-row gap-4"
              >
                <motion.button
                  whileHover={{ scale: 1.05, boxShadow: '0 20px 40px rgba(158,127,255,0.4)' }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleGetStarted}
                  className="group relative px-8 py-4 bg-gradient-to-r from-primary to-secondary text-white rounded-2xl font-semibold text-lg overflow-hidden shadow-xl shadow-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                  <span className="relative flex items-center gap-3">
                    Start Discussion
                    <MessageSquare className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleWatchDemo}
                  className="px-8 py-4 bg-white/5 border border-white/10 text-foreground rounded-2xl font-semibold text-lg hover:bg-white/10 transition-colors flex items-center gap-3"
                >
                  <Play className="w-5 h-5" />
                  Try Demo
                </motion.button>
              </motion.div>

              {/* Trust badges */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1, duration: 0.8 }}
                className="mt-12 flex items-center gap-8"
              >
                <div className="flex -space-x-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="w-10 h-10 rounded-full border-2 border-background bg-gradient-to-br from-primary/50 to-secondary/50"
                    />
                  ))}
                </div>
                <div className="text-sm text-muted-foreground">
                  <div className="flex items-center gap-1 text-yellow-500 mb-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  Trusted by 1,000+ developers
                </div>
              </motion.div>
            </motion.div>

            {/* Right content - AI Provider Orbit */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="hidden lg:block"
            >
              <AIProviderOrbit />
            </motion.div>
          </div>
        </div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2"
        >
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="flex flex-col items-center gap-2 text-muted-foreground"
          >
            <span className="text-sm">Scroll to explore</span>
            <ChevronDown className="w-6 h-6" />
          </motion.div>
        </motion.div>
      </motion.section>

      {/* Stats Section */}
      <section id="stats" className="relative py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur-xl border border-white/10 rounded-3xl p-12 md:p-16"
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-12">
              <StatCounter value={6} suffix="+" label="AI Providers" delay={0} />
              <StatCounter value={99} suffix="%" label="Uptime" delay={200} />
              <StatCounter value={500} suffix="ms" label="Avg Response" delay={400} />
              <StatCounter value={10} suffix="K+" label="Tasks/Day" delay={600} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative py-32 px-6">
        <div className="max-w-7xl mx-auto">
          {/* Section header */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-20"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full text-primary mb-6"
            >
              <Zap className="w-4 h-4" />
              <span className="text-sm font-medium">Powerful Features</span>
            </motion.div>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              Everything You Need
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              A complete toolkit for orchestrating AI workflows at enterprise scale
            </p>
          </motion.div>

          {/* Feature grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard
              icon={<Network className="w-8 h-8" />}
              title="Multi-AI Orchestration"
              description="Coordinate between Claude, Gemini, Codex, Ollama, Copilot, and Cursor seamlessly with intelligent routing."
              gradient="from-purple-500 to-indigo-600"
              delay={0.1}
            />
            <FeatureCard
              icon={<MessageSquare className="w-8 h-8" />}
              title="Real-time Collaboration"
              description="WebSocket-powered live updates. Chat with multiple AIs simultaneously in parallel, discussion, or consensus modes."
              gradient="from-blue-500 to-cyan-500"
              delay={0.2}
            />
            <FeatureCard
              icon={<Workflow className="w-8 h-8" />}
              title="Workflow Automation"
              description="Automated task pipelines with intelligent routing. Chain AI operations and process data seamlessly."
              gradient="from-emerald-500 to-teal-500"
              delay={0.3}
            />
            <FeatureCard
              icon={<Shield className="w-8 h-8" />}
              title="Enterprise Security"
              description="SOC2 compliant with end-to-end encryption. Role-based access control and audit logging."
              gradient="from-orange-500 to-red-500"
              delay={0.4}
            />
            <FeatureCard
              icon={<BarChart3 className="w-8 h-8" />}
              title="Analytics & Monitoring"
              description="Track performance, costs, and usage across all providers. Real-time dashboards and alerting."
              gradient="from-pink-500 to-rose-500"
              delay={0.5}
            />
            <FeatureCard
              icon={<Bot className="w-8 h-8" />}
              title="Agent Automation"
              description="Deploy autonomous agents with tool access. Let AI handle complex multi-step workflows."
              gradient="from-violet-500 to-purple-600"
              delay={0.6}
            />
          </div>
        </div>
      </section>

      {/* AI Providers Section */}
      <section id="providers" className="relative py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl sm:text-5xl font-bold text-foreground mb-6">
              6 AI Providers, One Platform
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Use the best AI for each task. Intelligent routing picks the optimal provider.
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {AIProviders.map((provider, index) => (
              <motion.div
                key={provider.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -8, scale: 1.05 }}
                className="bg-card/50 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-center hover:border-primary/30 transition-colors"
              >
                <motion.div
                  className="text-4xl mb-4"
                  animate={{ rotate: [0, -5, 5, 0] }}
                  transition={{ duration: 2, repeat: Infinity, delay: index * 0.3 }}
                >
                  {provider.icon}
                </motion.div>
                <div className="font-semibold text-foreground">{provider.name}</div>
                <div className="flex items-center justify-center gap-1 mt-2">
                  <CheckCircle2
                    className="w-4 h-4"
                    style={{ color: provider.color }}
                  />
                  <span className="text-sm text-muted-foreground">Active</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="relative py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl sm:text-5xl font-bold text-foreground mb-6">
              Built for Developers
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              From code review to content generation, NCO handles it all.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8">
            {[
              {
                title: 'Code Review & Analysis',
                description: 'Get multi-AI perspectives on your code. Claude for security, Codex for performance, Gemini for patterns.',
                icon: GitBranch,
                items: ['Security scanning', 'Performance optimization', 'Best practices'],
              },
              {
                title: 'Content Generation',
                description: 'Create high-quality content with AI consensus. Multiple models ensure accuracy and quality.',
                icon: MessageSquare,
                items: ['Documentation', 'Marketing copy', 'Technical writing'],
              },
              {
                title: 'Task Automation',
                description: 'Automate complex workflows with AI agents. From data processing to report generation.',
                icon: Workflow,
                items: ['Data processing', 'Report generation', 'Email automation'],
              },
              {
                title: 'Real-time Monitoring',
                description: 'Track all AI operations in real-time. Get alerts, analyze costs, and optimize performance.',
                icon: BarChart3,
                items: ['Cost tracking', 'Performance metrics', 'Usage analytics'],
              },
            ].map((useCase, index) => (
              <motion.div
                key={useCase.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="bg-card/50 backdrop-blur-xl border border-white/10 rounded-3xl p-8 hover:border-primary/30 transition-colors group"
              >
                <div className="flex items-start gap-6">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <useCase.icon className="w-7 h-7" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-foreground mb-3">
                      {useCase.title}
                    </h3>
                    <p className="text-muted-foreground mb-4">{useCase.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {useCase.items.map((item) => (
                        <span
                          key={item}
                          className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-32 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative overflow-hidden"
          >
            {/* Background glow */}
            <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-secondary/20 to-accent/20 rounded-3xl blur-3xl" />

            <div className="relative bg-gradient-to-br from-card/90 to-card/70 backdrop-blur-xl border border-white/20 rounded-3xl p-12 md:p-20 text-center">
              {/* Decorative elements */}
              <div className="absolute top-0 left-0 w-64 h-64 bg-gradient-to-br from-primary/30 to-transparent rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
              <div className="absolute bottom-0 right-0 w-64 h-64 bg-gradient-to-br from-secondary/30 to-transparent rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />

              <div className="relative z-10">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary/20 border border-primary/30 rounded-full text-primary mb-8"
                >
                  <Rocket className="w-4 h-4" />
                  <span className="text-sm font-medium">Start Now</span>
                </motion.div>

                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 }}
                  className="text-4xl sm:text-5xl md:text-6xl font-bold text-foreground mb-6"
                >
                  Ready to Orchestrate
                  <br />
                  <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                    Your AI Workflow?
                  </span>
                </motion.h2>

                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 }}
                  className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto"
                >
                  Join developers who are building the future with multi-AI orchestration.
                  Free to start, unlimited potential.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.3 }}
                  className="flex flex-col sm:flex-row gap-4 justify-center"
                >
                  <motion.button
                    whileHover={{
                      scale: 1.05,
                      boxShadow: '0 20px 40px rgba(158,127,255,0.4)',
                    }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleGetStarted}
                    className="group px-10 py-5 bg-gradient-to-r from-primary to-secondary text-white rounded-2xl font-semibold text-lg overflow-hidden relative shadow-xl shadow-primary/30"
                  >
                    <span className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                    <span className="relative flex items-center gap-3">
                      Launch Dashboard
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </motion.button>
                </motion.div>

                {/* Quick stats */}
                <motion.div
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 }}
                  className="mt-12 flex flex-wrap justify-center gap-8 text-sm text-muted-foreground"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Free to start
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    No credit card required
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    Setup in 2 minutes
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      </main>

      {/* Footer */}
      <footer className="relative border-t border-white/10 bg-card/30 backdrop-blur-xl py-16 px-6" role="contentinfo">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            {/* Brand */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                  <Brain className="w-6 h-6 text-white" />
                </div>
                <span className="font-bold text-xl text-foreground">NCO Platform</span>
              </div>
              <p className="text-muted-foreground max-w-md">
                Neural CLI Orchestrator - The most powerful multi-AI orchestration platform
                for developers and enterprises.
              </p>
            </div>

            {/* Links */}
            <div>
              <h4 className="font-semibold text-foreground mb-4">Platform</h4>
              <ul className="space-y-3 text-muted-foreground">
                <li>
                  <Link to="/dashboard" className="hover:text-primary transition-colors">
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/chat" className="hover:text-primary transition-colors">
                    AI Chat
                  </Link>
                </li>
                <li>
                  <Link to="/tasks" className="hover:text-primary transition-colors">
                    Tasks
                  </Link>
                </li>
                <li>
                  <Link to="/settings" className="hover:text-primary transition-colors">
                    Settings
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-foreground mb-4">Resources</h4>
              <ul className="space-y-3 text-muted-foreground">
                <li>
                  <Link to="/monitoring" className="hover:text-primary transition-colors">
                    Monitoring
                  </Link>
                </li>
                <li>
                  <Link to="/plan" className="hover:text-primary transition-colors">
                    Plans
                  </Link>
                </li>
                <li>
                  <Link to="/security" className="hover:text-primary transition-colors">
                    Security
                  </Link>
                </li>
                <li>
                  <Link to="/learning" className="hover:text-primary transition-colors">
                    Learning
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom */}
          <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-muted-foreground">
              &copy; 2025 NCO Platform. Neural CLI Orchestrator v2.0
            </p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Built with AI
              </span>
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                For Developers
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
