/**
 * Vision API Integration
 *
 * Provides image-to-code generation using bolt.diy's vision-capable providers
 */

import { unifiedProviderRouter } from './unified-provider-router';
import { boltDiyBridge } from './bolt-diy-bridge';

export interface VisionRequest {
  image: File | string; // Base64 encoded string or File object
  prompt: string;
  provider?: string; // Optional: specify provider, otherwise auto-select
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface VisionResponse {
  success: boolean;
  content?: string;
  provider?: string;
  model?: string;
  error?: string;
}

/**
 * Generate code from image using vision-capable AI providers
 */
export async function generateFromImage(request: VisionRequest): Promise<VisionResponse> {
  try {
    // Initialize router if needed
    await unifiedProviderRouter.initialize();

    // Get vision-capable providers
    const visionProviders = unifiedProviderRouter.getVisionProviders();

    if (visionProviders.length === 0) {
      return {
        success: false,
        error: 'No vision-capable providers available',
      };
    }

    // Select provider
    let selectedProvider = request.provider;
    if (!selectedProvider) {
      // Auto-select first available vision provider
      selectedProvider = visionProviders[0].provider;
    } else {
      // Verify provider supports vision
      const provider = unifiedProviderRouter.getRoute(selectedProvider);
      if (!provider || !provider.supportsVision) {
        return {
          success: false,
          error: `Provider ${selectedProvider} does not support vision`,
        };
      }
    }

    // Convert image to base64 if needed
    let imageBase64: string;
    if (request.image instanceof File) {
      imageBase64 = await fileToBase64(request.image);
    } else {
      // Assume it's already base64
      imageBase64 = request.image;
    }

    // Stream response
    let fullContent = '';
    const content = await unifiedProviderRouter.streamTask(
      selectedProvider,
      request.prompt,
      {
        image: imageBase64,
        model: request.model,
        temperature: request.temperature,
        maxTokens: request.maxTokens,
      },
      (chunk) => {
        fullContent += chunk;
      }
    );

    return {
      success: true,
      content: fullContent || content,
      provider: selectedProvider,
      model: request.model,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Convert File to Base64 string
 */
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix if present
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Get available vision providers
 */
export async function getVisionProviders(): Promise<
  Array<{
    id: string;
    name: string;
    models: string[];
  }>
> {
  await unifiedProviderRouter.initialize();

  const visionProviders = unifiedProviderRouter.getVisionProviders();

  return visionProviders.map((route) => ({
    id: route.provider,
    name: route.provider,
    models: route.models || [],
  }));
}

/**
 * Check if provider supports vision
 */
export async function supportsVision(provider: string): Promise<boolean> {
  await unifiedProviderRouter.initialize();

  const route = unifiedProviderRouter.getRoute(provider);
  return route?.supportsVision || false;
}
