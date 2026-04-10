import { Activity, ArrowRight, Award, Baby, Bone, Brain, Calendar, CheckCircle, Clock, Contact, Eye, Heart, Mail, MapPin, Navigation, Phone, Shield, Sparkles, Star, Stethoscope, Users } from 'lucide-react';

import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface ServiceCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  delay?: number;
}

interface DoctorCardProps {
  name: string;
  specialty: string;
  experience: string;
  image: string;
  delay?: number;
}

const ServiceCard: React.FC<ServiceCardProps> = ({ icon, title, description, delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -8, scale: 1.02 }}
      className="bg-card border border-border rounded-2xl p-8 hover:shadow-xl transition-all duration-300 hover:border-primary/50 group"
    >
      <div className="flex items-center gap-4 mb-4">
        <div className="p-4 bg-primary/10 rounded-xl text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-300">
          {icon}
        </div>
        <h3 className="text-xl font-semibold text-foreground">{title}</h3>
      </div>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </motion.div>
  );
};

const DoctorCard: React.FC<DoctorCardProps> = ({ name, specialty, experience, image, delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ y: -8 }}
      className="bg-card border border-border rounded-2xl overflow-hidden hover:shadow-xl transition-all duration-300 hover:border-primary/50"
    >
      <div className="relative h-64 overflow-hidden">
        <img 
          src={image} 
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
      </div>
      <div className="p-6">
        <h3 className="text-xl font-semibold text-foreground mb-1">{name}</h3>
        <p className="text-primary font-medium mb-2">{specialty}</p>
        <p className="text-sm text-muted-foreground">{experience}</p>
        <div className="flex items-center gap-1 mt-4">
          {[...Array(5)].map((_, i) => (
            <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
          ))}
        </div>
      </div>
    </motion.div>
  );
};

const HospitalLandingPage: React.FC = () => {
  const [appointmentForm, setAppointmentForm] = useState({
    name: '',
    phone: '',
    email: '',
    date: '',
    department: '',
    message: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Handle form submission
    alert('예약 요청이 접수되었습니다. 곧 연락드리겠습니다.');
    setAppointmentForm({
      name: '',
      phone: '',
      email: '',
      date: '',
      department: '',
      message: ''
    });
  };

  const services = [
    {
      icon: <Heart className="w-6 h-6" />,
      title: '심장내과',
      description: '최첨단 심장 진단 및 치료 시설로 심장 건강을 전문적으로 관리합니다.'
    },
    {
      icon: <Brain className="w-6 h-6" />,
      title: '신경과',
      description: '뇌졸중, 치매, 두통 등 신경계 질환의 정확한 진단과 치료를 제공합니다.'
    },
    {
      icon: <Baby className="w-6 h-6" />,
      title: '소아과',
      description: '아이들의 건강한 성장을 위한 전문적인 소아 진료 서비스를 제공합니다.'
    },
    {
      icon: <Eye className="w-6 h-6" />,
      title: '안과',
      description: '최신 레이저 기술과 정밀 진단으로 눈 건강을 보호합니다.'
    },
    {
      icon: <Bone className="w-6 h-6" />,
      title: '정형외과',
      description: '관절, 척추, 외상 등 근골격계 질환의 전문 치료를 제공합니다.'
    },
    {
      icon: <Stethoscope className="w-6 h-6" />,
      title: '일반의',
      description: '전문적인 건강 검진과 일상적인 질병 치료를 종합적으로 제공합니다.'
    }
  ];

  const doctors = [
    {
      name: '김철수',
      specialty: '심장내과 전문의',
      experience: '20년 경력',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=400'
    },
    {
      name: '이영희',
      specialty: '신경과 전문의',
      experience: '15년 경력',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=400'
    },
    {
      name: '박민수',
      specialty: '소아과 전문의',
      experience: '12년 경력',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=400'
    },
    {
      name: '정수진',
      specialty: '안과 전문의',
      experience: '18년 경력',
      image: 'https://images.pexels.com/photos/4173251/pexels-photo-4173251.jpeg?auto=compress&cs=tinysrgb&w=400'
    }
  ];

  const stats = [
    { icon: <Users className="w-8 h-8" />, value: '50,000+', label: '연간 환자 수' },
    { icon: <Award className="w-8 h-8" />, value: '30+', label: '전문의' },
    { icon: <Activity className="w-8 h-8" />, value: '99.8%', label: '환자 만족도' },
    { icon: <Shield className="w-8 h-8" />, value: '24/7', label: '응급실 운영' }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Stethoscope className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">건강병원</h1>
                <p className="text-xs text-muted-foreground">Health Hospital</p>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#services" className="text-foreground hover:text-primary transition-colors">진료과목</a>
              <a href="#doctors" className="text-foreground hover:text-primary transition-colors">의료진</a>
              <a href="#facilities" className="text-foreground hover:text-primary transition-colors">시설안내</a>
              <a href="#appointment" className="text-foreground hover:text-primary transition-colors">예약하기</a>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-colors"
            >
              <a href="#appointment">예약하기</a>
            </motion.button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative overflow-hidden pt-20">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-background to-background" />
        <div className="absolute inset-0 bg-[url('https://images.pexels.com/photos/263402/pexels-photo-263402.jpeg?auto=compress&cs=tinysrgb&w=1920')] opacity-10 bg-cover bg-center" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-24">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center max-w-4xl mx-auto"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary mb-8"
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-medium">믿을 수 있는 의료 서비스</span>
            </motion.div>
            
            <h1 className="text-5xl md:text-7xl font-bold text-foreground mb-6 leading-tight">
              당신의 건강을
              <span className="block text-primary mt-2">소중히 돌봅니다</span>
            </h1>
            
            <p className="text-xl md:text-2xl text-muted-foreground mb-12 max-w-3xl mx-auto leading-relaxed">
              최첨단 의료 시설과 경험 많은 전문의진이 함께하는 
              <br className="hidden md:block" />
              종합 병원에서 최고의 의료 서비스를 경험하세요.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-8 py-4 bg-primary text-primary-foreground rounded-lg font-semibold text-lg 
                         hover:bg-primary/90 transition-colors flex items-center gap-2 shadow-lg"
              >
                <a href="#appointment">온라인 예약</a>
                <ArrowRight className="w-5 h-5" />
              </motion.button>
              
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-8 py-4 bg-card border border-border text-foreground rounded-lg font-semibold text-lg 
                         hover:bg-muted transition-colors flex items-center gap-2"
              >
                <Phone className="w-5 h-5" />
                <a href="tel:02-1234-5678">02-1234-5678</a>
              </motion.button>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-muted/30 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-8"
          >
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="text-center"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full text-primary mb-4">
                  {stat.icon}
                </div>
                <div className="text-4xl font-bold text-foreground mb-2">{stat.value}</div>
                <div className="text-muted-foreground">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Services Section */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            진료과목
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            다양한 전문 진료과목으로 환자 여러분의 건강을 책임집니다
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((service, index) => (
            <ServiceCard
              key={service.title}
              icon={service.icon}
              title={service.title}
              description={service.description}
              delay={index * 0.1}
            />
          ))}
        </div>
      </section>

      {/* Doctors Section */}
      <section id="doctors" className="bg-muted/30 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
              전문의진
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              경험과 전문성을 갖춘 의료진이 최상의 진료를 제공합니다
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {doctors.map((doctor, index) => (
              <DoctorCard
                key={doctor.name}
                name={doctor.name}
                specialty={doctor.specialty}
                experience={doctor.experience}
                image={doctor.image}
                delay={index * 0.1}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Facilities Section */}
      <section id="facilities" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            최첨단 시설
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            최신 의료 장비와 쾌적한 환경으로 최고의 의료 서비스를 제공합니다
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative h-96 rounded-2xl overflow-hidden group"
          >
            <img 
              src="https://images.pexels.com/photos/263402/pexels-photo-263402.jpeg?auto=compress&cs=tinysrgb&w=800"
              alt="병원 시설"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/50 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-8">
              <h3 className="text-2xl font-bold text-foreground mb-2">현대적인 병원 건물</h3>
              <p className="text-muted-foreground">쾌적하고 안전한 진료 환경</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative h-96 rounded-2xl overflow-hidden group"
          >
            <img 
              src="https://images.pexels.com/photos/263402/pexels-photo-263402.jpeg?auto=compress&cs=tinysrgb&w=800"
              alt="의료 장비"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/50 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-8">
              <h3 className="text-2xl font-bold text-foreground mb-2">최신 의료 장비</h3>
              <p className="text-muted-foreground">정확한 진단을 위한 첨단 장비</p>
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          {[
            { icon: <CheckCircle className="w-6 h-6" />, title: '24시간 응급실', description: '언제든지 응급 진료 가능' },
            { icon: <CheckCircle className="w-6 h-6" />, title: '건강검진센터', description: '종합 건강검진 프로그램' },
            { icon: <CheckCircle className="w-6 h-6" />, title: '입원 시설', description: '편안한 입원 환경 제공' }
          ].map((facility, index) => (
            <motion.div
              key={facility.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="bg-card border border-border rounded-xl p-6"
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  {facility.icon}
                </div>
                <h3 className="text-lg font-semibold text-foreground">{facility.title}</h3>
              </div>
              <p className="text-muted-foreground">{facility.description}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Appointment Section */}
      <section id="appointment" className="bg-muted/30 py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
              온라인 예약
            </h2>
            <p className="text-xl text-muted-foreground">
              간편하게 온라인으로 예약하세요
            </p>
          </motion.div>

          <motion.form
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            onSubmit={handleSubmit}
            className="bg-card border border-border rounded-2xl p-8 shadow-xl"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">이름</label>
                <input
                  type="text"
                  required
                  value={appointmentForm.name}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, name: e.target.value })}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">연락처</label>
                <input
                  type="tel"
                  required
                  value={appointmentForm.phone}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">이메일</label>
                <input
                  type="email"
                  required
                  value={appointmentForm.email}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, email: e.target.value })}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">희망 날짜</label>
                <input
                  type="date"
                  required
                  value={appointmentForm.date}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, date: e.target.value })}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-foreground mb-2">진료과목</label>
                <select
                  required
                  value={appointmentForm.department}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, department: e.target.value })}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">선택해주세요</option>
                  {services.map(service => (
                    <option key={service.title} value={service.title}>{service.title}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-foreground mb-2">증상 및 문의사항</label>
                <textarea
                  value={appointmentForm.message}
                  onChange={(e) => setAppointmentForm({ ...appointmentForm, message: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                />
              </div>
            </div>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full px-8 py-4 bg-primary text-primary-foreground rounded-lg font-semibold text-lg hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
            >
              예약 신청하기
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          </motion.form>
        </div>
      </section>

      {/* Contact Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">
            연락처 정보
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: <Phone className="w-6 h-6" />, title: '전화', content: '02-1234-5678', link: 'tel:02-1234-5678' },
            { icon: <Mail className="w-6 h-6" />, title: '이메일', content: 'info@hospital.com', link: 'mailto:info@hospital.com' },
            { icon: <MapPin className="w-6 h-6" />, title: '주소', content: '서울특별시 강남구 테헤란로 123', link: '#' }
          ].map((contact, index) => (
            <motion.a
              key={contact.title}
              href={contact.link}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              whileHover={{ y: -4 }}
              className="bg-card border border-border rounded-xl p-6 hover:shadow-lg transition-all duration-300 hover:border-primary/50 group"
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="p-3 bg-primary/10 rounded-lg text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  {contact.icon}
                </div>
                <h3 className="text-lg font-semibold text-foreground">{contact.title}</h3>
              </div>
              <p className="text-muted-foreground">{contact.content}</p>
            </motion.a>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-12 bg-card border border-border rounded-xl p-8"
        >
          <div className="flex items-center gap-4 mb-4">
            <Clock className="w-6 h-6 text-primary" />
            <h3 className="text-xl font-semibold text-foreground">진료 시간</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-muted-foreground">
            <div>
              <p className="font-medium text-foreground mb-2">평일</p>
              <p>오전 9시 - 오후 6시</p>
            </div>
            <div>
              <p className="font-medium text-foreground mb-2">토요일</p>
              <p>오전 9시 - 오후 1시</p>
            </div>
            <div>
              <p className="font-medium text-foreground mb-2">일요일 및 공휴일</p>
              <p>휴진 (응급실 24시간 운영)</p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-muted-foreground">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Stethoscope className="w-5 h-5 text-primary" />
                </div>
                <p className="font-semibold text-foreground">건강병원</p>
              </div>
              <p className="text-sm">서울특별시 강남구 테헤란로 123</p>
              <p className="text-sm">Tel: 02-1234-5678 | Email: info@hospital.com</p>
            </div>
            <div className="flex gap-6 text-sm text-muted-foreground">
              <a href="#services" className="hover:text-foreground transition-colors">진료과목</a>
              <a href="#doctors" className="hover:text-foreground transition-colors">의료진</a>
              <a href="#facilities" className="hover:text-foreground transition-colors">시설안내</a>
              <a href="#appointment" className="hover:text-foreground transition-colors">예약하기</a>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-border text-center text-sm text-muted-foreground">
            <p>© 2025 건강병원. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HospitalLandingPage;
