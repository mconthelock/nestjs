import { BadRequestException, Controller, Get, Post, Body, Query, Param, Delete } from '@nestjs/common';
import { QcTargetService } from './qc-target.service';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';
import { GetRejectNoDto } from './dto/get-reject-no.dto';
import { GetRejectDetailDto } from './dto/get-reject-detail.dto';
import { GetDailyDetailDto } from './dto/get-daily-detail.dto';
import { SavePinLayoutDto } from './dto/save-pin-layout.dto';

@Controller('qc-target')
export class QcTargetController {
  constructor(private readonly qcTargetService: QcTargetService) {}

  // GET qc-target/master?fyear=2026  (ไม่ส่ง fyear = คืนทุกปี)
  @Get('master')
  getMaster(@Query('fyear') fyear?: string) {
    if (fyear === undefined || fyear === '') return this.qcTargetService.getMaster();
    const y = Number(fyear);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) {
      throw new BadRequestException('fyear must be a valid year');
    }
    return this.qcTargetService.getMaster(y);
  }

  @Post('save-master')
  saveMaster(@Body() dto: SaveQcTargetDto) {
    return this.qcTargetService.saveMaster(dto);
  }

  //Delete master
  @Delete('delete-master/:id')
  deleteMaster(@Param('id') id: number) {
    return this.qcTargetService.deleteMaster(id);
  }
  
  @Get('pin-layout')
  getPinLayout() {
    return this.qcTargetService.getPinLayout();
  }

  /**
   * POST qc-target/save-pin-layout
   * payload: { "NAME": "P1", "X": 1.5, "Y": 2.5, "Z": 0 }
   * มี NAME อยู่แล้ว = update, ยังไม่มี = insert
   */
  @Post('save-pin-layout')
  savePinLayout(@Body() dto: SavePinLayoutDto) {
    return this.qcTargetService.savePinLayout(dto);
  }

  /**
   * DELETE qc-target/delete-pin-layout/:name
   */
  @Delete('delete-pin-layout/:name')
  deletePinLayout(@Param('name') name: string) {
    return this.qcTargetService.deletePinLayout(name);
  }

  /**
   * POST qc-target/get-reject-no
   * payload: { "year": 2026 }  // ไม่บังคับ, ปี ค.ศ. (เม.ย. 2026 - มี.ค. 2027), ไม่ส่ง = period ปัจจุบัน
   * response: [{ SEC, RES_SECCODE, TOTAL_CASE, TOTAL_QTY, TOTAL_LOSS, PERIOD: "YYYY-MM" }]
   */
  @Post('get-reject-no')
  getRejectNo(@Body() dto: GetRejectNoDto) {
    return this.qcTargetService.getRejectNo(dto);
  }

  /**
   * POST qc-target/get-reject-list
   * payload: { "year": 2026 }  // ไม่บังคับ, ไม่ส่ง = ปีของ period ปัจจุบัน
   * response: ทุกคอลัมน์ของ VIEW_QC_BOARDING_RN ที่ FYEAR = year
   */
  @Post('get-reject-list')
  getRejectList(@Body() dto: GetRejectNoDto) {
    return this.qcTargetService.getRejectList(dto);
  }

  /**
   * POST qc-target/get-reject-detail
   * payload: { "year": 2026, "resSecCode": "051403" }  // year ไม่บังคับ
   * response: ทุกคอลัมน์ของ WEBFORM.VIEW_RN_REPORT เรียงตาม DREQDATE ล่าสุดก่อน
   */
  @Post('get-reject-detail')
  getRejectDetail(@Body() dto: GetRejectDetailDto) {
    return this.qcTargetService.getRejectDetail(dto);
  }

  /**
   * POST qc-target/get-daily-list
   * payload: { "year": 2026 }  // ไม่บังคับ, ไม่ส่ง = period ปัจจุบัน
   * response: ทุกคอลัมน์ของ WEBFORM.VIEW_EDR_REPORT ใน period เม.ย. year - มี.ค. year+1 (CST != 3)
   */
  @Post('get-daily-list')
  getDailyList(@Body() dto: GetRejectNoDto) {
    return this.qcTargetService.getDailyList(dto);
  }

  /**
   * POST qc-target/get-trouble-list
   * payload: { "year": 2026 }  // ไม่บังคับ, ไม่ส่ง = period ปัจจุบัน
   * response: ทุกคอลัมน์ของ TRRECORD ที่ DATEISSUE ใน period เม.ย. year - มี.ค. year+1
   */
  @Post('get-trouble-list')
  getTroubleList(@Body() dto: GetRejectNoDto) {
    return this.qcTargetService.getTroubleList(dto);
  }

  /**
   * POST qc-target/get-daily-detail
   * payload: { "year": 2026, "sSecCode": "060704" }  // year ไม่บังคับ
   * response: ทุกคอลัมน์ของ WEBFORM.VIEW_EDR_REPORT เรียงตาม DREQDATE ล่าสุดก่อน
   */
  @Post('get-daily-detail')
  getDailyDetail(@Body() dto: GetDailyDetailDto) {
    return this.qcTargetService.getDailyDetail(dto);
  }

  /**
   * POST qc-target/get-daily-no
   * payload: { "year": 2026 }  // ไม่บังคับ, ปี ค.ศ. (เม.ย. 2026 - มี.ค. 2027), ไม่ส่ง = period ปัจจุบัน
   * response: [{ PERIOD: "YYYY-MM", SSEC, TOTAL_QTY }]
   */
  @Post('get-daily-no')
  getDailyNo(@Body() dto: GetRejectNoDto) {
    return this.qcTargetService.getDailyNo(dto);
  }
}
