/**
 * RemoteProjectConnect
 * SSH 연결 및 원격 프로젝트 생성 다이얼로그
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Server,
  Key,
  User,
  Lock,
  FileKey,
  Plug,
  CheckCircle,
  AlertCircle,
  Loader,
  Folder,
  Save,
} from 'lucide-react';
import type { SSHConnectionConfig, RemoteProject } from '@/lib/ssh/types';
import { sshClient } from '@/lib/ssh';

import { componentLogger } from '@/lib/logger';
interface RemoteProjectConnectProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect?: (connectionId: string) => void;
  onCreateProject?: (project: RemoteProject) => void;
  existingConnection?: SSHConnectionConfig;
}

type AuthType = 'password' | 'privateKey' | 'agent';
type Step = 'connection' | 'project';

export function RemoteProjectConnect({
  isOpen,
  onClose,
  onConnect,
  onCreateProject,
  existingConnection,
}: RemoteProjectConnectProps) {
  // Connection form state
  const [step, setStep] = useState<Step>('connection');
  const [connectionName, setConnectionName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState('');
  const [authType, setAuthType] = useState<AuthType>('password');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');

  // Project form state
  const [projectName, setProjectName] = useState('');
  const [remotePath, setRemotePath] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [description, setDescription] = useState('');

  // UI state
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [testError, setTestError] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  // Pre-fill from existing connection
  useEffect(() => {
    if (existingConnection) {
      setConnectionName(existingConnection.name || '');
      setHost(existingConnection.host);
      setPort(existingConnection.port);
      setUsername(existingConnection.username);
      setAuthType(existingConnection.authType);
    }
  }, [existingConnection]);

  const getConfig = (): SSHConnectionConfig => ({
    name: connectionName || `${username}@${host}`,
    host,
    port,
    username,
    authType,
    ...(authType === 'password' && { password }),
    ...(authType === 'privateKey' && { privateKey, passphrase }),
  });

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    setTestError('');

    try {
      const success = await sshClient.testConnection(getConfig());
      setTestResult(success ? 'success' : 'error');
      if (!success) {
        setTestError('연결 실패');
      }
    } catch (error) {
      setTestResult('error');
      setTestError(error instanceof Error ? error.message : '연결 테스트 실패');
    } finally {
      setIsTesting(false);
    }
  };

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const result = await sshClient.connect(getConfig());
      setConnectionId(result.connectionId);
      onConnect?.(result.connectionId);
      setStep('project');
    } catch (error) {
      setTestResult('error');
      setTestError(error instanceof Error ? error.message : '연결 실패');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCreateProject = async () => {
    if (!connectionId) return;

    setIsCreatingProject(true);
    try {
      const project = await sshClient.createProject({
        connectionId,
        name: projectName,
        remotePath,
        localPath: localPath || undefined,
        description: description || undefined,
      });
      onCreateProject?.(project);
      onClose();
    } catch (error) {
      componentLogger.error('Failed to create project:', error);
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleClose = () => {
    // Reset state
    setStep('connection');
    setConnectionName('');
    setHost('');
    setPort(22);
    setUsername('');
    setAuthType('password');
    setPassword('');
    setPrivateKey('');
    setPassphrase('');
    setProjectName('');
    setRemotePath('');
    setLocalPath('');
    setDescription('');
    setTestResult(null);
    setTestError('');
    setConnectionId(null);
    onClose();
  };

  const isConnectionValid = host && username && (
    authType === 'password' ? password :
    authType === 'privateKey' ? privateKey :
    true
  );

  const isProjectValid = projectName && remotePath;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        onClick={(e) => e.target === e.currentTarget && handleClose()}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/20 rounded-lg">
                <Server className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white">
                  {step === 'connection' ? 'SSH 연결' : '원격 프로젝트 생성'}
                </h2>
                <p className="text-xs text-slate-400">
                  {step === 'connection'
                    ? '원격 서버에 연결합니다'
                    : '연결된 서버에서 프로젝트를 설정합니다'
                  }
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-4">
            {step === 'connection' ? (
              <>
                {/* Connection Name */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    연결 이름 (선택)
                  </label>
                  <input
                    type="text"
                    value={connectionName}
                    onChange={(e) => setConnectionName(e.target.value)}
                    placeholder="My Server"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {/* Host & Port */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      <Server className="w-3.5 h-3.5 inline mr-1" />
                      호스트
                    </label>
                    <input
                      type="text"
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      placeholder="example.com 또는 192.168.1.1"
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-24">
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      포트
                    </label>
                    <input
                      type="number"
                      value={port}
                      onChange={(e) => setPort(parseInt(e.target.value) || 22)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Username */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <User className="w-3.5 h-3.5 inline mr-1" />
                    사용자명
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="root"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {/* Auth Type */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    인증 방식
                  </label>
                  <div className="flex gap-2">
                    {[
                      { value: 'password', label: '비밀번호', icon: Lock },
                      { value: 'privateKey', label: '개인키', icon: FileKey },
                      { value: 'agent', label: 'SSH Agent', icon: Key },
                    ].map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        onClick={() => setAuthType(value as AuthType)}
                        className={`
                          flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border
                          transition-colors
                          ${authType === value
                            ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                          }
                        `}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-sm">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Password */}
                {authType === 'password' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      <Lock className="w-3.5 h-3.5 inline mr-1" />
                      비밀번호
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}

                {/* Private Key */}
                {authType === 'privateKey' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        <FileKey className="w-3.5 h-3.5 inline mr-1" />
                        개인키 (PEM 형식)
                      </label>
                      <textarea
                        value={privateKey}
                        onChange={(e) => setPrivateKey(e.target.value)}
                        placeholder="-----BEGIN RSA PRIVATE KEY-----"
                        rows={4}
                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none font-mono text-xs resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        패스프레이즈 (선택)
                      </label>
                      <input
                        type="password"
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        placeholder="키 암호 (없으면 비워두세요)"
                        className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {/* Test Result */}
                {testResult && (
                  <div className={`
                    flex items-center gap-2 p-3 rounded-lg
                    ${testResult === 'success'
                      ? 'bg-green-500/10 text-green-400'
                      : 'bg-red-500/10 text-red-400'
                    }
                  `}>
                    {testResult === 'success' ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    <span className="text-sm">
                      {testResult === 'success' ? '연결 테스트 성공!' : testError}
                    </span>
                  </div>
                )}
              </>
            ) : (
              /* Project Form */
              <>
                <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-lg text-green-400 mb-4">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-sm">연결됨: {connectionName || `${username}@${host}`}</span>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    프로젝트 이름 *
                  </label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="My Remote Project"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    <Folder className="w-3.5 h-3.5 inline mr-1" />
                    원격 경로 *
                  </label>
                  <input
                    type="text"
                    value={remotePath}
                    onChange={(e) => setRemotePath(e.target.value)}
                    placeholder="/home/user/project"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    로컬 동기화 경로 (선택)
                  </label>
                  <input
                    type="text"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    placeholder="./sync/project"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    설명 (선택)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="프로젝트 설명"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-slate-700">
            {step === 'connection' ? (
              <>
                <button
                  onClick={handleTestConnection}
                  disabled={!isConnectionValid || isTesting}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isTesting ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plug className="w-4 h-4" />
                  )}
                  테스트
                </button>
                <button
                  onClick={handleConnect}
                  disabled={!isConnectionValid || isConnecting}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isConnecting ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Server className="w-4 h-4" />
                  )}
                  연결
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setStep('connection')}
                  className="px-4 py-2 text-slate-400 hover:text-white transition-colors"
                >
                  뒤로
                </button>
                <button
                  onClick={handleCreateProject}
                  disabled={!isProjectValid || isCreatingProject}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isCreatingProject ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  프로젝트 생성
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default RemoteProjectConnect;
