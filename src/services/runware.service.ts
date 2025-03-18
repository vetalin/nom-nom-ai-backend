import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { TranslateService } from './translate.service';
import { v4 as uuidv4 } from 'uuid';
import { LoggerService } from './logger.service';

interface RunwareDataResponse {
  data: RunwareResponse[];
}

interface RunwareResponse {
  taskType: string;
  imageUUID: string;
  taskUUID: string;
  seed: number;
  imageBase64Data: string;
}

interface RunwareWebhookPayload {
  customerId: string;
  reason: string;
  event: string;
  source: string;
  timestamp: string;
}

@Injectable()
export class RunwareService {
  private readonly baseURL: string;
  private readonly apiKey: string;
  private readonly logger: LoggerService;
  private readonly apiUrl: string = 'https://api.runware.ai/v1';

  constructor(
    private readonly configService: ConfigService,
    private translateService: TranslateService,
    logger: LoggerService,
  ) {
    this.logger = logger;
    this.logger.addContext('RunwareService');

    this.baseURL = this.configService.get('RUNWARE_API_BASE_URL');
    this.apiKey = this.configService.get('RUNWARE_API_KEY');

    this.logger.log('Runware service initialized', RunwareService.name);
  }

  async generateDishImage(dishTitle: string): Promise<Buffer> {
    try {
      const prompt = await this.generatePrompt(dishTitle);
      const payload = [
        {
          taskUUID: uuidv4(),
          taskType: 'imageInference',
          positivePrompt: prompt,
          negativePrompt:
            'blurry, bad quality, distorted, deformed, text, watermark',
          modelId: 'runware:100@1',
          outputFormat: 'WEBP',
          numberResults: 1,
          width: 1024,
          height: 576, // соотношение сторон 16:9
          steps: 4,
          CFGScale: 1,
          scheduler: 'FlowMatchEulerDiscreteScheduler',
          outputType: ['base64Data'],
          includeCost: false,
        },
      ];

      const response = await axios.post<RunwareDataResponse>(
        this.apiUrl,
        payload,
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (!response.data.data?.[0]?.imageBase64Data) {
        this.logger.error('API Response:', { responseData: response.data });
        throw new Error('No image data in response');
      }

      const imageData = response.data.data[0];
      this.logger.log(
        `Generated image UUID: ${imageData.imageUUID}, Task UUID: ${imageData.taskUUID}`,
      );

      return Buffer.from(imageData.imageBase64Data, 'base64');
    } catch (error) {
      this.logger.error(
        `Failed to generate image for dish ${dishTitle}: ${error.message}`,
      );
      throw error;
    }
  }

  private async generatePrompt(dishTitle: string): Promise<string> {
    const englishDishTitle = await this.translateService.translate(dishTitle);
    return `Professional food photography of ${englishDishTitle}, appetizing presentation, restaurant quality, soft lighting, high resolution, 4k, detailed, realistic, on a beautiful plate, garnished, styled food, commercial food photography`;
  }
}
