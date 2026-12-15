import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should report ok with uptime and timestamp', () => {
      const report = appController.health();

      expect(report.status).toBe('ok');
      expect(report.uptime).toBeTypeOf('number');
      expect(Number.isNaN(Date.parse(report.timestamp))).toBe(false);
    });
  });
});
