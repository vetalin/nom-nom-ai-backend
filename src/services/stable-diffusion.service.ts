import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { TranslateService } from './translate.service';
import { FormData } from 'formdata-node';

@Injectable()
export class StableDiffusionService {
  private readonly logger = new Logger(StableDiffusionService.name);
  private readonly apiKey: string;
  private readonly apiUrl: string;

  constructor(
    private configService: ConfigService,
    private translateService: TranslateService,
  ) {
    this.apiKey = this.configService.get('STABLE_DIFFUSION_API_KEY');
    this.apiUrl = this.configService.get('STABLE_DIFFUSION_API_URL');
  }

  async generateDishImage(dishTitle: string): Promise<Buffer> {
    try {
      const prompt = await this.generatePrompt(dishTitle);
      const payload = {
        prompt,
        negative_prompt: 'blurry, bad quality, distorted, deformed',
        seed: 0,
        aspect_ratio: '16:9',
        output_format: 'jpeg',
        model: 'sd3.5-medium',
      };

      const response = await axios.postForm(
        this.apiUrl,
        axios.toFormData(payload, new FormData()),
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            Accept: 'image/*',
          },
          responseType: 'arraybuffer',
          validateStatus: undefined,
        },
      );

      return Buffer.from(response.data);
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
