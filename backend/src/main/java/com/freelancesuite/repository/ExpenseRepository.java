package com.freelancesuite.repository;

import com.freelancesuite.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByProjectId(Long projectId);

    /** Recorded (non-labour) expenses per project, for a page of projects in one query. */
    @Query("SELECT e.project.id, COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.project.id IN :projectIds GROUP BY e.project.id")
    List<Object[]> sumByProjectIds(@Param("projectIds") java.util.Collection<Long> projectIds);

    long countByProjectId(Long projectId);
}
