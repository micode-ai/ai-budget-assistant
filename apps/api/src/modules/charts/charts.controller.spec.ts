import { ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ChartsController } from './charts.controller';
import { AdhocChartSpecDto } from './dto/adhoc-chart.dto';

const baseDto = {
  measure: 'expense',
  subjectKind: 'auto',
  groupBy: 'category',
  form: 'pie',
  period: 'this_month',
};

describe('ChartsController adhoc image', () => {
  const getPng = jest.fn();
  const controller = new ChartsController({ getPng } as never);
  const req = { user: { id: 'u1' }, accountId: 'a1' } as never;
  const makeRes = () => ({ set: jest.fn(), send: jest.fn() });

  beforeEach(() => getPng.mockReset());

  it('scopes by req.accountId and req.user.id and sends a PNG', async () => {
    const png = Buffer.from('png');
    getPng.mockResolvedValue({ ok: true, png, caption: 'c' });
    const res = makeRes();
    await controller.adhocImage(req, { ...baseDto, subject: 'x' } as AdhocChartSpecDto, res as never);
    expect(getPng).toHaveBeenCalledWith('u1', 'a1', expect.objectContaining({ groupBy: 'category' }));
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Content-Type': 'image/png', 'Cache-Control': 'no-store' }),
    );
    expect(res.send).toHaveBeenCalledWith(png);
  });

  it('maps tier_required to 403 TIER_REQUIRED', async () => {
    getPng.mockResolvedValue({ ok: false, refusal: 'tier_required' });
    const err = await controller
      .adhocImage(req, baseDto as AdhocChartSpecDto, makeRes() as never)
      .catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse()).toMatchObject({ code: 'TIER_REQUIRED' });
  });

  it('maps no_data to 422', async () => {
    getPng.mockResolvedValue({ ok: false, refusal: 'no_data' });
    const err = await controller
      .adhocImage(req, baseDto as AdhocChartSpecDto, makeRes() as never)
      .catch((e) => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(err.getResponse()).toMatchObject({ refusal: 'no_data' });
  });

  it('maps clarification to 422', async () => {
    getPng.mockResolvedValue({ ok: false, needsClarification: true, names: ['a', 'b'] });
    const err = await controller
      .adhocImage(req, baseDto as AdhocChartSpecDto, makeRes() as never)
      .catch((e) => e);
    expect(err).toBeInstanceOf(UnprocessableEntityException);
    expect(err.getResponse()).toMatchObject({ names: ['a', 'b'] });
  });
});

describe('AdhocChartSpecDto', () => {
  const check = (o: object) => validate(plainToInstance(AdhocChartSpecDto, o));

  it('accepts a valid spec', async () => {
    expect(await check(baseDto)).toHaveLength(0);
  });

  it('rejects an unknown groupBy', async () => {
    const errs = await check({ ...baseDto, groupBy: 'weekday' });
    expect(errs.map((e) => e.property)).toContain('groupBy');
  });

  it('rejects a malformed date and an over-long subject', async () => {
    const errs = await check({ ...baseDto, startDate: '1/2/2026', subject: 'x'.repeat(81) });
    expect(errs.map((e) => e.property)).toEqual(expect.arrayContaining(['startDate', 'subject']));
  });

  it('declares no amount or rows field', () => {
    const src = new AdhocChartSpecDto();
    expect(Object.keys(src)).toEqual([]);
    expect(Reflect.getMetadata('design:type', AdhocChartSpecDto.prototype, 'rows')).toBeUndefined();
    expect(Reflect.getMetadata('design:type', AdhocChartSpecDto.prototype, 'amount')).toBeUndefined();
  });
});
