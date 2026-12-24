import {
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
    ListGitlabMergeRequestsDto,
    ListGitlabProjectsDto,
} from './dto/gitlab-query.dto';
import { GitlabService } from './gitlab.service';

@ApiTags('GitLab')
@Controller('gitlab')
export class GitlabController {
    constructor(private readonly gitlabService: GitlabService) {}

    @Get('health')
    @ApiOperation({
        summary: 'Check GitLab configuration and server reachability',
    })
    checkHealth() {
        return this.gitlabService.checkHealth();
    }

    @Get('projects')
    @ApiOperation({ summary: 'List accessible GitLab projects' })
    listProjects(@Query() query: ListGitlabProjectsDto) {
        return this.gitlabService.listProjects(query);
    }

    @Get('projects/:projectId/merge-requests')
    @ApiOperation({ summary: 'List Merge Requests for a GitLab project' })
    @ApiParam({ name: 'projectId', description: 'GitLab numeric project ID' })
    listMergeRequests(
        @Param('projectId') projectId: string,
        @Query() query: ListGitlabMergeRequestsDto,
    ) {
        return this.gitlabService.listMergeRequests(projectId, query);
    }

    @Get('projects/:projectId/merge-requests/:mrIid')
    @ApiOperation({
        summary:
            'Get Merge Request details, commits, changed files, and formatted release notes',
    })
    @ApiParam({ name: 'projectId', description: 'GitLab numeric project ID' })
    @ApiParam({ name: 'mrIid', description: 'Merge Request IID' })
    getMergeRequestDetail(
        @Param('projectId') projectId: string,
        @Param('mrIid', ParseIntPipe) mrIid: number,
    ) {
        return this.gitlabService.getMergeRequestDetail(projectId, mrIid);
    }
}
