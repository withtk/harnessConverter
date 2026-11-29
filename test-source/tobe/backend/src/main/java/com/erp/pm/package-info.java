/**
 * PM(설비보전) 업무. AS-IS com.erp.pm 을 기능별 하위 패키지로 옮긴다.
 * <pre>
 * com.erp.pm.equipment   설비 마스터   (AS-IS EquipmentCommand / EquipmentService / EquipmentDao)
 * com.erp.pm.workorder   작업지시      (AS-IS WorkOrderCommand / WorkOrderDao)
 *   ├ XxxController  @RestController, /api/pm/...
 *   ├ XxxService     @Service, @Transactional
 *   ├ XxxMapper      @Mapper  + resources/mapper/pm/XxxMapper.xml
 *   └ dto/           요청·응답 record
 * </pre>
 */
package com.erp.pm;
