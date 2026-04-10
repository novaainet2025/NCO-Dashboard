import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Calendar, Clock, Shield, Sparkles, Heart, Activity } from 'lucide-react'
import { useRef } from 'react'

const Hero = () => {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start']
  })
  
  const y = useTransform(scrollYProgress, [0, 1], [0, -200])
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0])

  return (
    <section
      ref={containerRef}
      id="home"
      className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20"
    >
      {/* Layered Background with Depth */}
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-background" />
      
      {/* Animated Medical Pattern Overlay */}
      <div className="absolute inset-0 opacity-[0.03]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_2px_2px,rgba(158,127,255,0.15)_1px,transparent_0)] bg-[length:40px_40px]" />
      </div>

      {/* Hero Image with Parallax */}
      <motion.div 
        style={{ y }}
        className="absolute inset-0 z-0"
      >
        <div className="absolute inset-0 bg-[url('https://images.pexels.com/photos/4021775/pexels-photo-4021775.jpeg?auto=compress&cs=tinysrgb&w=1920')] bg-cover bg-center" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/95 via-background/80 to-background/60" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/40 via-transparent to-background/40" />
      </motion.div>
      
      {/* Animated Gradient Orbs with Medical Theme */}
      <motion.div
        className="absolute top-20 left-20 w-[500px] h-[500px] bg-primary/20 rounded-full blur-3xl"
        animate={{
          x: [0, 150, 0],
          y: [0, 100, 0],
          scale: [1, 1.3, 1],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
      <motion.div
        className="absolute bottom-20 right-20 w-[600px] h-[600px] bg-accent/20 rounded-full blur-3xl"
        animate={{
          x: [0, -150, 0],
          y: [0, -100, 0],
          scale: [1, 1.4, 1],
        }}
        transition={{
          duration: 30,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
      <motion.div
        className="absolute top-1/2 left-1/2 w-[400px] h-[400px] bg-secondary/15 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"
        animate={{
          scale: [1, 1.5, 1],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Floating Medical Icons */}
      <motion.div
        className="absolute top-32 right-32 z-10"
        animate={{
          y: [0, -20, 0],
          rotate: [0, 5, 0],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <div className="w-16 h-16 bg-primary/20 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-primary/30">
          <Heart className="w-8 h-8 text-primary" />
        </div>
      </motion.div>

      <motion.div
        className="absolute bottom-32 left-32 z-10"
        animate={{
          y: [0, 20, 0],
          rotate: [0, -5, 0],
        }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <div className="w-16 h-16 bg-accent/20 backdrop-blur-sm rounded-2xl flex items-center justify-center border border-accent/30">
          <Activity className="w-8 h-8 text-accent" />
        </div>
      </motion.div>

      <motion.div
        style={{ opacity }}
        className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="space-y-8"
        >
          {/* Premium Badge with Animation */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="inline-flex items-center space-x-3 px-6 py-3 bg-surface/90 backdrop-blur-md rounded-full border border-primary/40 shadow-lg shadow-primary/20"
          >
            <motion.div
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            >
              <Sparkles className="w-5 h-5 text-primary" />
            </motion.div>
            <span className="text-sm font-semibold text-text">JCI 국제 의료기관 인증</span>
            <Shield className="w-5 h-5 text-primary" />
          </motion.div>

          {/* Main Heading with Gradient Animation */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="text-6xl md:text-8xl lg:text-9xl font-bold text-text leading-tight tracking-tight"
          >
            <span className="block mb-2">당신의 건강을 위한</span>
            <motion.span
              className="block bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent bg-[length:200%_auto]"
              animate={{
                backgroundPosition: ['0% center', '200% center', '0% center'],
              }}
              transition={{
                duration: 8,
                repeat: Infinity,
                ease: 'linear',
              }}
            >
              최고의 선택
            </motion.span>
          </motion.h1>

          {/* Subheading with Fade In */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="text-2xl md:text-3xl text-textSecondary max-w-4xl mx-auto leading-relaxed font-light"
          >
            최신 의료 기술과 경험 많은 전문의가 함께하는
            <br />
            <span className="text-text">환자 중심의 맞춤형 의료 서비스</span>를 제공합니다
          </motion.p>

          {/* Enhanced CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.8 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-6"
          >
            <motion.a
              href="#contact"
              whileHover={{ 
                scale: 1.05, 
                boxShadow: '0 25px 50px rgba(158, 127, 255, 0.4)',
                y: -2
              }}
              whileTap={{ scale: 0.95 }}
              className="group relative px-10 py-5 bg-gradient-to-r from-primary via-accent to-primary bg-[length:200%_auto] text-white rounded-full font-bold text-lg flex items-center space-x-3 shadow-2xl shadow-primary/40 overflow-hidden"
              style={{
                backgroundPosition: '0% center',
              }}
              onHoverStart={(e) => {
                e.currentTarget.style.backgroundPosition = '100% center'
              }}
              onHoverEnd={(e) => {
                e.currentTarget.style.backgroundPosition = '0% center'
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <Calendar className="w-6 h-6 relative z-10" />
              <span className="relative z-10">온라인 예약</span>
              <ArrowRight className="w-6 h-6 relative z-10 group-hover:translate-x-2 transition-transform" />
            </motion.a>
            
            <motion.a
              href="#services"
              whileHover={{ 
                scale: 1.05,
                borderColor: 'rgba(158, 127, 255, 0.6)',
                y: -2
              }}
              whileTap={{ scale: 0.95 }}
              className="px-10 py-5 bg-surface/80 backdrop-blur-md border-2 border-primary/40 text-text rounded-full font-bold text-lg hover:bg-surface transition-all shadow-lg"
            >
              진료과목 보기
            </motion.a>
          </motion.div>

          {/* Enhanced Stats with Icons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.8 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-16 max-w-5xl mx-auto"
          >
            {[
              { icon: Clock, label: '24시간 응급실', value: '365일', color: 'text-primary' },
              { icon: Shield, label: '전문의', value: '50+명', color: 'text-accent' },
              { icon: Calendar, label: '연간 환자 수', value: '100K+', color: 'text-secondary' },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 + index * 0.1, duration: 0.5 }}
                whileHover={{ 
                  scale: 1.05, 
                  y: -8,
                  transition: { type: 'spring', stiffness: 300 }
                }}
                className="group relative p-8 bg-surface/80 backdrop-blur-md rounded-3xl border border-border/50 hover:border-primary/50 transition-all shadow-xl"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10">
                  <motion.div
                    whileHover={{ rotate: [0, -10, 10, 0] }}
                    transition={{ duration: 0.5 }}
                  >
                    <stat.icon className={`w-12 h-12 ${stat.color} mx-auto mb-4`} />
                  </motion.div>
                  <div className="text-5xl font-bold text-text mb-2 bg-gradient-to-r from-text to-textSecondary bg-clip-text text-transparent">
                    {stat.value}
                  </div>
                  <div className="text-base text-textSecondary font-medium">{stat.label}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Enhanced Scroll Indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5, duration: 1 }}
        className="absolute bottom-12 left-1/2 transform -translate-x-1/2 z-10"
      >
        <motion.div
          animate={{ y: [0, 12, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="flex flex-col items-center space-y-2"
        >
          <span className="text-xs text-textSecondary uppercase tracking-wider font-medium">스크롤</span>
          <div className="w-6 h-10 border-2 border-textSecondary/50 rounded-full flex justify-center p-2">
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-1.5 h-4 bg-gradient-to-b from-primary to-accent rounded-full"
            />
          </div>
        </motion.div>
      </motion.div>
    </section>
  )
}

export default Hero
